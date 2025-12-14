import json

import pandas as pd
import pytest

from services.data_service import extract_model_and_tokens


def test_extract_model_from_dict():
    # Simulate Postgres JSONB returning a dict directly
    content = {
        "attributes": {
            "mlflow.spanInputs": json.dumps({"model": "gpt-4-dict"}),
            "mlflow.spanOutputs": json.dumps(
                {"usage": {"prompt_tokens": 5, "completion_tokens": 5}}
            ),
        }
    }
    model, t_in, t_out = extract_model_and_tokens(content)
    assert model == "gpt-4-dict"
    assert t_in == 5
    assert t_out == 5


def test_extract_model_success_chat_usage():
    # Content with mlflow.chat.tokenUsage
    content = json.dumps(
        {
            "attributes": {
                "mlflow.spanInputs": json.dumps({"model": "gemini-pro"}),
                "mlflow.chat.tokenUsage": json.dumps(
                    {"input_tokens": 100, "output_tokens": 200}
                ),
            }
        }
    )

    model, t_in, t_out = extract_model_and_tokens(content)
    assert model == "gemini-pro"
    assert t_in == 100
    assert t_out == 200


def test_extract_model_success():
    # Real content from the user's database
    content = json.dumps(
        {
            "attributes": {
                "mlflow.spanInputs": json.dumps(
                    {"model": "gemini-2.5-flash", "contents": []}
                ),
                "mlflow.spanOutputs": json.dumps(
                    {"usage": {"prompt_tokens": 10, "completion_tokens": 20}}
                ),
            }
        }
    )

    model, t_in, t_out = extract_model_and_tokens(content)
    assert model == "gemini-2.5-flash"
    assert t_in == 10
    assert t_out == 20


def test_extract_model_missing():
    # Content without model info (e.g. non-LLM span)
    content = json.dumps({"attributes": {"some.other.key": "value"}})

    model, t_in, t_out = extract_model_and_tokens(content)
    assert model == "Unknown"
    assert t_in == 0
    assert t_out == 0


def test_extract_model_malformed_json():
    content = "invalid json"
    model, t_in, t_out = extract_model_and_tokens(content)
    assert model == "Unknown"
