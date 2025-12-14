import json
import os
import uuid
from unittest.mock import AsyncMock, MagicMock, patch

import pandas as pd
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

import core.database as database
from core.database import init_db
from main import app
from services.alert_service import check_alerts
from services.data_service import (
    extract_model_and_tokens,
    get_span_level_df,
    get_trace_level_df,
)

# Initialize DB for tests (creates reports, alert_rules, etc.)
init_db()

client = TestClient(app)


@pytest.fixture
def mock_trace_data():
    """Returns a sample DataFrame mimicking the result of the SQL query in get_trace_level_df"""
    data = {
        "request_id": ["req1", "req1", "req2"],
        "timestamp_ms": [1700000000000, 1700000000000, 1700086400000],
        "latency": [100, 100, 200],
        "status": ["OK", "OK", "ERROR"],
        "scenario": ["chat", "chat", "code"],
        "span_content": [
            json.dumps(
                {
                    "attributes": {
                        "mlflow.spanInputs": json.dumps({"model": "gpt-4"}),
                        "mlflow.spanOutputs": json.dumps(
                            {"usage": {"prompt_tokens": 10, "completion_tokens": 20}}
                        ),
                    }
                }
            ),
            json.dumps({"attributes": {}}),  # Child span without info
            json.dumps(
                {
                    "attributes": {
                        "mlflow.spanInputs": json.dumps({"model": "claude-3"}),
                        "mlflow.spanOutputs": json.dumps(
                            {"usage": {"prompt_tokens": 5, "completion_tokens": 5}}
                        ),
                    }
                }
            ),
        ],
        "feedback_value": ["1.0", None, "-1.0"],  # Mock feedback values
    }
    return pd.DataFrame(data)


def test_extract_model_and_tokens_valid():
    content = json.dumps(
        {
            "attributes": {
                "mlflow.spanInputs": json.dumps({"model": "test-model"}),
                "mlflow.spanOutputs": json.dumps(
                    {"usage": {"prompt_tokens": 1, "completion_tokens": 2}}
                ),
            }
        }
    )
    model, t_in, t_out = extract_model_and_tokens(content)
    assert model == "test-model"
    assert t_in == 1
    assert t_out == 2


def test_extract_model_and_tokens_empty_attributes():
    content = json.dumps({"attributes": {}})
    model, t_in, t_out = extract_model_and_tokens(content)
    assert model == "Unknown"
    assert t_in == 0
    assert t_out == 0


def test_extract_model_and_tokens_malformed_json():
    model, t_in, t_out = extract_model_and_tokens("not json")
    assert model == "Unknown"
    assert t_in == 0
    assert t_out == 0


def test_extract_model_and_tokens_none():
    model, t_in, t_out = extract_model_and_tokens(None)
    assert model == "Unknown"
    assert t_in == 0
    assert t_out == 0


def test_extract_model_and_tokens_nested_json_error():
    content = json.dumps({"attributes": {"mlflow.spanInputs": "not json"}})
    model, t_in, t_out = extract_model_and_tokens(content)
    assert model == "Unknown"


def test_extract_model_and_tokens_json_exception():
    # Mock json.loads specifically in services.data_service
    with patch("services.data_service.json.loads", side_effect=ValueError("Boom")):
        model, t_in, t_out = extract_model_and_tokens('{"a":1}')
        assert model == "Unknown"


@patch("services.data_service.pd.read_sql")
def test_get_trace_level_df(mock_read_sql, mock_trace_data):
    mock_read_sql.return_value = mock_trace_data

    df = get_trace_level_df()

    # Check aggregation
    assert len(df) == 2  # req1 (merged) and req2

    # Req1: Should have model gpt-4 (from first span), tokens 10+0=10 / 20+0=20
    req1 = df[df["request_id"] == "req1"].iloc[0]
    assert req1["model"] == "gpt-4"
    assert req1["tokens_input"] == 10
    assert req1["tokens_output"] == 20
    assert req1["scenario"] == "chat"

    # Req2
    req2 = df[df["request_id"] == "req2"].iloc[0]
    assert req2["model"] == "claude-3"
    assert req2["status"] == "ERROR"


@patch("services.data_service.pd.read_sql")
def test_get_trace_level_df_empty(mock_read_sql):
    mock_read_sql.return_value = pd.DataFrame()
    df = get_trace_level_df()
    assert df.empty


@patch("services.data_service.pd.read_sql")
def test_get_span_level_df_deduplication(mock_read_sql):
    # Simulate: Root (Non-LLM) -> Span A (LLM) -> Span B (LLM)
    # Span B is nested in A. We should only count A.
    data = pd.DataFrame(
        [
            {
                "trace_id": "t1",
                "span_id": "root",
                "parent_span_id": None,
                "start_time_unix_nano": 1000,
                "end_time_unix_nano": 2000,
                "status": "OK",
                "span_content": json.dumps({"attributes": {}}),  # Unknown model
            },
            {
                "trace_id": "t1",
                "span_id": "A",
                "parent_span_id": "root",
                "start_time_unix_nano": 1100,
                "end_time_unix_nano": 1900,
                "status": "OK",
                "span_content": json.dumps(
                    {
                        "attributes": {
                            "mlflow.spanInputs": json.dumps({"model": "gpt-4"}),
                            "mlflow.chat.tokenUsage": json.dumps(
                                {"input_tokens": 10, "output_tokens": 10}
                            ),
                        }
                    }
                ),
            },
            {
                "trace_id": "t1",
                "span_id": "B",
                "parent_span_id": "A",
                "start_time_unix_nano": 1200,
                "end_time_unix_nano": 1800,
                "status": "OK",
                "span_content": json.dumps(
                    {
                        "attributes": {
                            "mlflow.spanInputs": json.dumps({"model": "gpt-4"}),
                            "mlflow.chat.tokenUsage": json.dumps(
                                {"input_tokens": 10, "output_tokens": 10}
                            ),
                        }
                    }
                ),
            },
        ]
    )
    mock_read_sql.return_value = data

    df = get_span_level_df()

    # Should have 1 row (Span A), Span B dropped
    assert len(df) == 1
    assert df.iloc[0]["span_id"] == "A"
    assert df.iloc[0]["model"] == "gpt-4"


@patch("services.data_service.pd.read_sql")
def test_get_span_level_df_siblings(mock_read_sql):
    # Simulate: Root -> Span A (LLM), Root -> Span B (LLM)
    # Siblings. Should keep both.
    data = pd.DataFrame(
        [
            {
                "trace_id": "t1",
                "span_id": "root",
                "parent_span_id": None,
                "start_time_unix_nano": 1000,
                "end_time_unix_nano": 2000,
                "status": "OK",
                "span_content": json.dumps({"attributes": {}}),
            },
            {
                "trace_id": "t1",
                "span_id": "A",
                "parent_span_id": "root",
                "start_time_unix_nano": 1100,
                "end_time_unix_nano": 1900,
                "status": "OK",
                "span_content": json.dumps(
                    {
                        "attributes": {
                            "mlflow.spanInputs": json.dumps({"model": "gpt-4"})
                        }
                    }
                ),
            },
            {
                "trace_id": "t1",
                "span_id": "B",
                "parent_span_id": "root",
                "start_time_unix_nano": 1200,
                "end_time_unix_nano": 1800,
                "status": "OK",
                "span_content": json.dumps(
                    {
                        "attributes": {
                            "mlflow.spanInputs": json.dumps({"model": "gpt-4"})
                        }
                    }
                ),
            },
        ]
    )
    mock_read_sql.return_value = data

    df = get_span_level_df()

    assert len(df) == 2


def test_root():
    response = client.get("/")
    assert response.status_code == 200
    assert "MLOps Sentinel" in response.json()["message"]


@patch("routers.metrics.calculate_timeseries_data")
def test_get_timeseries_data(mock_calc):
    # Mock return value
    mock_data = [
        {
            "timestamp": "Jan 01",
            "requests": 2,
            "errors": 1,
            "avgLatencyP50": 100,
            "avgLatencyP90": 200,
            "tokenInput": 30,
            "tokenOutput": 30,
            "totalTokens": 60,
        }
    ]
    mock_calc.return_value = mock_data

    response = client.get("/api/timeseries")
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 1
    assert result[0]["requests"] == 2


@patch("routers.metrics.calculate_timeseries_data")
def test_get_timeseries_empty(mock_calc):
    mock_calc.return_value = []
    response = client.get("/api/timeseries")
    assert response.status_code == 200
    assert response.json() == []


@patch("routers.metrics.calculate_model_stats")
def test_get_model_stats(mock_calc):
    mock_data = [
        {
            "model": "gpt-4",
            "totalCalls": 2,
            "avgLatency": 150,
            "errorRate": 0.5,
            "tokenInput": 20,
            "tokenOutput": 20,
            "totalTokens": 40,
        }
    ]
    mock_calc.return_value = mock_data

    response = client.get("/api/stats/models")
    assert response.status_code == 200
    stats = response.json()
    assert stats[0]["model"] == "gpt-4"


@patch("routers.metrics.calculate_model_stats")
def test_get_model_stats_empty(mock_calc):
    mock_calc.return_value = []
    response = client.get("/api/stats/models")
    assert response.json() == []


@patch("routers.metrics.calculate_scenario_stats")
def test_get_scenario_stats(mock_calc):
    mock_data = [
        {
            "scenario": "chat",
            "totalCalls": 1,
            "avgLatency": 100,
            "errorRate": 0.0,
            "tokenInput": 10,
            "tokenOutput": 10,
            "totalTokens": 20,
        }
    ]
    mock_calc.return_value = mock_data

    response = client.get("/api/stats/scenarios")
    assert response.status_code == 200
    stats = response.json()
    assert len(stats) == 1
    assert stats[0]["scenario"] == "chat"


@patch("routers.metrics.calculate_scenario_stats")
def test_get_scenario_stats_empty(mock_calc):
    mock_calc.return_value = []
    response = client.get("/api/stats/scenarios")
    assert response.json() == []


@patch("routers.logs.get_trace_level_df")
def test_get_recent_logs(mock_get_trace_level_df):
    data = pd.DataFrame(
        [
            {
                "request_id": "r1",
                "timestamp": pd.Timestamp("2023-01-01 10:00:00"),
                "model": "gpt-4",
                "scenario": "chat",
                "latency": 100,
                "tokens_input": 10,
                "tokens_output": 10,
                "status": "OK",
            }
        ]
    )
    mock_get_trace_level_df.return_value = data

    response = client.get("/api/logs/recent?limit=10")
    assert response.status_code == 200
    logs = response.json()
    assert len(logs) == 1
    assert logs[0]["id"] == "r1"
    assert logs[0]["status"] == "success"


@patch("routers.logs.get_trace_level_df")
def test_get_recent_logs_error_status(mock_get_trace_level_df):
    data = pd.DataFrame(
        [
            {
                "request_id": "r2",
                "timestamp": pd.Timestamp("2023-01-01 10:00:00"),
                "model": "gpt-4",
                "scenario": "chat",
                "latency": 100,
                "tokens_input": 0,
                "tokens_output": 0,
                "status": "ERROR",
            }
        ]
    )
    mock_get_trace_level_df.return_value = data

    response = client.get("/api/logs/recent")
    logs = response.json()
    assert logs[0]["status"] == "error"
    assert logs[0]["errorType"] == "ERROR"


@patch("routers.logs.get_trace_level_df")
def test_get_recent_logs_empty(mock_get_trace_level_df):
    mock_get_trace_level_df.return_value = pd.DataFrame()
    response = client.get("/api/logs/recent")
    assert response.json() == []


def test_get_reports():
    # Reports table is in sqlite/mlflow.db, initialized by init_db
    response = client.get("/api/reports")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_update_alert_not_found():
    rule = {
        "name": "Updated Rule",
        "metric": "error_rate",
        "threshold": 5.0,
        "condition": ">",
        "enabled": True,
        "channels": ["slack"],
        "severity": "warning",
    }
    response = client.put("/api/alerts/nonexistent_id", json=rule)
    assert response.status_code == 404


def test_create_and_update_alert():
    # 1. Create
    rule = {
        "name": "Test Rule",
        "metric": "error_rate",
        "threshold": 1.0,
        "condition": ">",
        "enabled": True,
        "channels": ["email"],
        "severity": "warning",
    }
    create_resp = client.post("/api/alerts", json=rule)
    print(f"CREATE RESP: {create_resp.json()}")
    assert create_resp.status_code == 200
    rule_id = create_resp.json()["id"]

    # Verify DB directly
    with database.engine.connect() as conn:
        row = conn.execute(
            text("SELECT * FROM alert_rules WHERE id=:id"), {"id": rule_id}
        ).fetchone()
        print(f"DB ROW: {row}")
        assert row is not None

    # 2. Update
    updated_rule = rule.copy()
    updated_rule["threshold"] = 2.0
    update_resp = client.put(f"/api/alerts/{rule_id}", json=updated_rule)
    print(f"UPDATE RESP: {update_resp.status_code} {update_resp.text}")
    assert update_resp.status_code == 200
    assert update_resp.json()["threshold"] == 2.0

    # 3. Clean up
    client.delete(f"/api/alerts/{rule_id}")


@patch("routers.reports.generate_performance_report")
@patch("routers.reports.calculate_timeseries_data")
@patch("routers.reports.calculate_model_stats")
def test_generate_report(mock_models, mock_ts, mock_gen_report):
    # Mock data
    mock_ts.return_value = []
    mock_models.return_value = []

    unique_id = f"REP-{uuid.uuid4()}"
    mock_meta = {
        "id": unique_id,
        "name": "Test Report",
        "date": "2023-01-01",
        "type": "Weekly",
        "size": "10KB",
        "status": "Ready",
        "file_path": "/tmp/test.pdf",
    }
    mock_gen_report.return_value = mock_meta

    response = client.post("/api/reports/generate?type=Weekly")
    assert response.status_code == 200
    assert response.json()["id"] == unique_id

    # Cleanup
    with database.engine.connect() as conn:
        conn.execute(text("DELETE FROM reports WHERE id = :id"), {"id": unique_id})
        conn.commit()


@patch("os.path.exists")
def test_download_report_success(mock_exists):
    unique_id = f"REP-{uuid.uuid4()}"
    with database.engine.connect() as conn:
        conn.execute(
            text(
                "INSERT INTO reports (id, name, date, type, size, status, file_path) VALUES (:id, 'DL', 'date', 'type', 'size', 'ok', '/tmp/dl.pdf')"
            ),
            {"id": unique_id},
        )
        conn.commit()

    mock_exists.return_value = True

    with open("/tmp/dl.pdf", "w") as f:
        f.write("dummy content")

    response = client.get(f"/api/reports/download/{unique_id}")
    assert response.status_code == 200

    # Clean up
    os.remove("/tmp/dl.pdf")
    with database.engine.connect() as conn:
        conn.execute(text("DELETE FROM reports WHERE id = :id"), {"id": unique_id})
        conn.commit()


def test_download_report_not_found_db():
    response = client.get("/api/reports/download/NONEXISTENT_XYZ")
    assert response.status_code == 404


@patch("os.path.exists")
def test_download_report_not_found_disk(mock_exists):
    unique_id = f"REP-{uuid.uuid4()}"
    with database.engine.connect() as conn:
        conn.execute(
            text(
                "INSERT INTO reports (id, name, date, type, size, status, file_path) VALUES (:id, 'DL', 'date', 'type', 'size', 'ok', '/tmp/missing.pdf')"
            ),
            {"id": unique_id},
        )
        conn.commit()

    mock_exists.return_value = False
    response = client.get(f"/api/reports/download/{unique_id}")
    assert response.status_code == 404

    with database.engine.connect() as conn:
        conn.execute(text("DELETE FROM reports WHERE id = :id"), {"id": unique_id})
        conn.commit()


def test_get_reports_list():
    response = client.get("/api/reports")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_check_alerts_trigger():
    # 1. Create a rule
    with database.engine.connect() as conn:
        conn.execute(text("DELETE FROM alert_rules"))  # clear
        conn.execute(
            text(
                """
            INSERT INTO alert_rules (id, name, metric, threshold, condition, enabled, channels, severity)
            VALUES ('rule1', 'Test Alert', 'error_rate', 5.0, '>', 1, '["email"]', 'warning')
        """
            )
        )
        conn.commit()

    # 2. Check with triggering metrics
    metrics = {"error_rate": 6.0}
    fired = check_alerts(metrics)

    assert len(fired) == 1
    assert fired[0]["rule_id"] == "rule1"

    # 3. Check history
    with database.engine.connect() as conn:
        res = conn.execute(
            text("SELECT * FROM alert_history WHERE rule_id='rule1'")
        ).fetchall()
        assert len(res) >= 1


def test_check_alerts_no_trigger():
    # 1. Create a rule
    with database.engine.connect() as conn:
        conn.execute(text("DELETE FROM alert_rules"))
        conn.execute(
            text(
                """
            INSERT INTO alert_rules (id, name, metric, threshold, condition, enabled, channels, severity)
            VALUES ('rule2', 'Test Alert', 'error_rate', 5.0, '>', 1, '["email"]', 'warning')
        """
            )
        )
        conn.commit()

    # 2. Check with safe metrics
    metrics = {"error_rate": 4.0}
    fired = check_alerts(metrics)
    assert len(fired) == 0


def test_check_alerts_disabled():
    with database.engine.connect() as conn:
        conn.execute(text("DELETE FROM alert_rules"))
        conn.execute(
            text(
                """
            INSERT INTO alert_rules (id, name, metric, threshold, condition, enabled, channels, severity)
            VALUES ('rule3', 'Test Alert', 'error_rate', 5.0, '>', 0, '["email"]', 'warning')
        """
            )
        )
        conn.commit()

    metrics = {"error_rate": 6.0}
    fired = check_alerts(metrics)
    assert len(fired) == 0


# --- Test Database Module ---
def test_database_pragma():
    # Force a connection to trigger the event listener
    with database.engine.connect() as conn:
        pass


def test_db_connection():
    # Verify the engine was created with correct args
    assert str(database.engine.url) == "sqlite:///mlflow.db"
    assert database.engine.dialect.name == "sqlite"
