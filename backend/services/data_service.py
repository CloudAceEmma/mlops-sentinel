import json
from datetime import datetime

import pandas as pd
from sqlalchemy import text

from core.database import engine


def extract_model_and_tokens(row):
    """Parses the spans content (JSON) to find model name and token usage."""
    model = "Unknown"
    tokens_input = 0
    tokens_output = 0

    if not row or pd.isna(row):
        return model, tokens_input, tokens_output

    try:
        # Handle case where DB driver returns dict (Postgres JSONB) or string (SQLite)
        if isinstance(row, dict):
            span_data = row
        else:
            span_data = json.loads(row)

        attributes = span_data.get("attributes", {})

        # 1. Try to find Model Name
        if "mlflow.spanInputs" in attributes:
            try:
                inputs = json.loads(attributes["mlflow.spanInputs"])
                if isinstance(inputs, dict):
                    model = inputs.get("model", model)
            except:
                pass

        # 2. Try to find Token Usage
        if "mlflow.chat.tokenUsage" in attributes:
            try:
                usage = json.loads(attributes["mlflow.chat.tokenUsage"])
                tokens_input = usage.get("input_tokens", tokens_input)
                tokens_output = usage.get("output_tokens", tokens_output)
                if tokens_input == 0 and "prompt_tokens" in usage:
                    tokens_input = usage["prompt_tokens"]
                if tokens_output == 0 and "completion_tokens" in usage:
                    tokens_output = usage["completion_tokens"]
            except:
                pass

        elif "mlflow.spanOutputs" in attributes:
            try:
                outputs = json.loads(attributes["mlflow.spanOutputs"])
                if isinstance(outputs, dict):
                    usage = outputs.get("usage", {})
                    if usage:
                        tokens_input = usage.get("prompt_tokens", 0)
                        tokens_output = usage.get("completion_tokens", 0)
            except:
                pass
    except Exception as e:
        print(f"Error parsing span content: {e}")

    return model, tokens_input, tokens_output


def get_trace_level_df():
    query = """
        SELECT 
            t.request_id,
            t.timestamp_ms,
            t.execution_time_ms as latency,
            t.status,
            e.name as scenario,
            s.content as span_content,
            a.value as feedback_value
        FROM trace_info t
        JOIN experiments e ON t.experiment_id = e.experiment_id
        LEFT JOIN spans s ON t.request_id = s.trace_id
        LEFT JOIN assessments a ON t.request_id = a.trace_id AND a.assessment_type = 'feedback'
        ORDER BY t.timestamp_ms DESC
        LIMIT 10000
    """
    df = pd.read_sql(query, engine)
    if df.empty:
        return df

    df["timestamp"] = pd.to_datetime(df["timestamp_ms"], unit="ms")
    extracted = df["span_content"].apply(extract_model_and_tokens)
    df["model_extracted"] = [x[0] for x in extracted]
    df["tokens_input"] = [x[1] for x in extracted]
    df["tokens_output"] = [x[2] for x in extracted]

    # Convert feedback to numeric, coercing errors
    df["feedback_value"] = pd.to_numeric(df["feedback_value"], errors="coerce")

    def agg_logic(x):
        models = [m for m in x["model_extracted"] if m != "Unknown"]
        model = models[0] if models else "Unknown"
        return pd.Series(
            {
                "timestamp": x["timestamp"].iloc[0],
                "latency": x["latency"].iloc[0],
                "status": x["status"].iloc[0],
                "scenario": x["scenario"].iloc[0],
                "model": model,
                "tokens_input": x["tokens_input"].sum(),
                "tokens_output": x["tokens_output"].sum(),
                "feedback": x[
                    "feedback_value"
                ].mean(),  # Average feedback for the trace if multiple
            }
        )

    df_agg = (
        df.groupby("request_id").apply(agg_logic, include_groups=False).reset_index()
    )
    return df_agg


def get_span_level_df():
    query = """
        SELECT 
            s.trace_id,
            s.span_id,
            s.parent_span_id,
            s.start_time_unix_nano,
            s.end_time_unix_nano,
            s.status,
            s.content as span_content
        FROM spans s
    """
    df = pd.read_sql(query, engine)
    if df.empty:
        return df

    df["latency"] = (df["end_time_unix_nano"] - df["start_time_unix_nano"]) / 1e6
    extracted = df["span_content"].apply(extract_model_and_tokens)
    df["model"] = [x[0] for x in extracted]
    df["tokens_input"] = [x[1] for x in extracted]
    df["tokens_output"] = [x[2] for x in extracted]

    df_llm = df[df["model"] != "Unknown"].copy()
    llm_span_ids = set(df_llm["span_id"])

    def is_nested_llm(row):
        return row["parent_span_id"] in llm_span_ids

    if not df_llm.empty:
        nested_mask = df_llm.apply(is_nested_llm, axis=1)
        df_llm = df_llm[~nested_mask]

    return df_llm


def get_realtime_metrics(window_minutes: int = 5):
    """Calculates metrics for the last N minutes."""
    cutoff_ms = int((datetime.now().timestamp() - (window_minutes * 60)) * 1000)

    query = text(
        """
        SELECT 
            t.execution_time_ms as latency,
            t.status
        FROM trace_info t
        WHERE t.timestamp_ms > :cutoff
    """
    )

    try:
        with engine.connect() as conn:
            df = pd.read_sql(query, conn, params={"cutoff": cutoff_ms})

        if df.empty:
            return {
                "request_volume": 0,
                "error_rate": 0.0,
                "latency_p50": 0.0,
                "latency_p90": 0.0,
            }

        return {
            "request_volume": len(df),
            "error_rate": (df["status"] != "OK").mean() * 100,
            "latency_p50": df["latency"].median(),
            "latency_p90": df["latency"].quantile(0.9),
        }
    except Exception as e:
        print(f"Error fetching realtime metrics: {e}")
        return None


async def calculate_timeseries_data():
    df = get_trace_level_df()
    if df.empty:
        return []

    daily = df.groupby(pd.Grouper(key="timestamp", freq="D")).agg(
        requests=("status", "count"),
        errors=("status", lambda x: (x != "OK").sum()),
        avgLatencyP50=("latency", "median"),
        avgLatencyP90=("latency", lambda x: x.quantile(0.9) if not x.empty else 0),
        tokenInput=("tokens_input", "sum"),
        tokenOutput=("tokens_output", "sum"),
    )

    result = []
    for date, row in daily.iterrows():
        if pd.isna(row["requests"]) or row["requests"] == 0:
            continue
        result.append(
            {
                "timestamp": date.strftime("%b %d"),
                "requests": int(row["requests"]),
                "errors": int(row["errors"]),
                "avgLatencyP50": int(
                    row["avgLatencyP50"] if not pd.isna(row["avgLatencyP50"]) else 0
                ),
                "avgLatencyP90": int(
                    row["avgLatencyP90"] if not pd.isna(row["avgLatencyP90"]) else 0
                ),
                "tokenInput": int(row["tokenInput"]),
                "tokenOutput": int(row["tokenOutput"]),
                "totalTokens": int(row["tokenInput"] + row["tokenOutput"]),
            }
        )
    return result


async def calculate_model_stats():
    # Use trace level DF to get feedback which is trace-level
    df_trace = get_trace_level_df()
    if df_trace.empty:
        return []

    stats = df_trace.groupby("model").agg(
        totalCalls=("request_id", "count"),
        avgLatency=("latency", "mean"),
        tokenInput=("tokens_input", "sum"),
        tokenOutput=("tokens_output", "sum"),
        errorRate=("status", lambda x: (x != "OK").mean()),
        avgFeedback=("feedback", "mean"),
    )

    result = []
    for model, row in stats.iterrows():
        result.append(
            {
                "model": model,
                "totalCalls": int(row["totalCalls"]),
                "avgLatency": int(row["avgLatency"]),
                "errorRate": float(row["errorRate"]),
                "tokenInput": int(row["tokenInput"]),
                "tokenOutput": int(row["tokenOutput"]),
                "totalTokens": int(row["tokenInput"] + row["tokenOutput"]),
                "avgFeedback": (
                    float(row["avgFeedback"])
                    if not pd.isna(row["avgFeedback"])
                    else 0.0
                ),
            }
        )
    return result


async def calculate_scenario_stats():
    df = get_trace_level_df()
    if df.empty:
        return []

    stats = df.groupby("scenario").agg(
        totalCalls=("request_id", "count"),
        avgLatency=("latency", "mean"),
        tokenInput=("tokens_input", "sum"),
        tokenOutput=("tokens_output", "sum"),
        errorRate=("status", lambda x: (x != "OK").mean()),
    )

    result = []
    for scenario, row in stats.iterrows():
        result.append(
            {
                "scenario": scenario,
                "totalCalls": int(row["totalCalls"]),
                "avgLatency": int(row["avgLatency"]),
                "errorRate": float(row["errorRate"]),
                "tokenInput": int(row["tokenInput"]),
                "tokenOutput": int(row["tokenOutput"]),
                "totalTokens": int(row["tokenInput"] + row["tokenOutput"]),
            }
        )
    return result
