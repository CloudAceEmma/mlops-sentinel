import json
from unittest.mock import MagicMock, patch

import pandas as pd
import pytest

from services.data_service import calculate_model_stats, get_trace_level_df


@pytest.mark.anyio
@patch("services.data_service.pd.read_sql")
async def test_calculate_model_stats_with_feedback(mock_read_sql):
    # Mock data mimicking the result of the SQL query in get_trace_level_df
    # including the new 'feedback_value' column from the join
    data = {
        "request_id": ["req1", "req2", "req3"],
        "timestamp_ms": [1700000000000, 1700000000000, 1700000000000],
        "latency": [100, 200, 150],
        "status": ["OK", "OK", "OK"],
        "scenario": ["chat", "chat", "chat"],
        "span_content": [
            json.dumps(
                {"attributes": {"mlflow.spanInputs": json.dumps({"model": "gpt-4"})}}
            ),
            json.dumps(
                {"attributes": {"mlflow.spanInputs": json.dumps({"model": "gpt-4"})}}
            ),
            json.dumps(
                {"attributes": {"mlflow.spanInputs": json.dumps({"model": "gpt-4"})}}
            ),
        ],
        # req1: 1.0, req2: -1.0, req3: NaN (no feedback)
        "feedback_value": ["1.0", "-1.0", None],
    }

    mock_read_sql.return_value = pd.DataFrame(data)

    # Run the function
    stats = await calculate_model_stats()

    # Assertions
    # We expect 1 model: gpt-4
    assert len(stats) == 1
    model_stat = stats[0]

    assert model_stat["model"] == "gpt-4"
    assert model_stat["totalCalls"] == 3

    # Avg feedback calculation:
    # req1: 1.0
    # req2: -1.0
    # req3: NaN -> treated as NaN in pandas mean calculation usually, ignoring it.
    # Mean of [1.0, -1.0] is 0.0? Or does our logic fillna?
    # In get_trace_level_df: df["feedback_value"] = pd.to_numeric(..., errors="coerce")
    # In aggregation: "feedback": x["feedback_value"].mean()
    # In calculate_model_stats: avgFeedback=("feedback", "mean")

    # Let's check the trace-level df logic first implicitly
    # Trace 1: 1.0
    # Trace 2: -1.0
    # Trace 3: NaN
    # Avg of (1.0, -1.0, NaN) = 0.0

    assert model_stat["avgFeedback"] == 0.0


@pytest.mark.anyio
@patch("services.data_service.pd.read_sql")
async def test_calculate_model_stats_positive_skew(mock_read_sql):
    data = {
        "request_id": ["req1", "req2"],
        "timestamp_ms": [1700000000000, 1700000000000],
        "latency": [100, 100],
        "status": ["OK", "OK"],
        "scenario": ["chat", "chat"],
        "span_content": [
            json.dumps(
                {"attributes": {"mlflow.spanInputs": json.dumps({"model": "gpt-4"})}}
            ),
            json.dumps(
                {"attributes": {"mlflow.spanInputs": json.dumps({"model": "gpt-4"})}}
            ),
        ],
        "feedback_value": ["1.0", "1.0"],
    }
    mock_read_sql.return_value = pd.DataFrame(data)

    stats = await calculate_model_stats()
    assert stats[0]["avgFeedback"] == 1.0
