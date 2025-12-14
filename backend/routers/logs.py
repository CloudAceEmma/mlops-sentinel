import uuid
from datetime import datetime

import pandas as pd
from fastapi import APIRouter
from sqlalchemy import text

from core.database import engine
from schemas import Feedback
from services.data_service import get_trace_level_df

router = APIRouter(prefix="/api/logs", tags=["logs"])


@router.get("/recent")
async def get_recent_logs(limit: int = 20):
    df = get_trace_level_df()
    if df.empty:
        return []

    # Get feedback from assessments table
    with engine.connect() as conn:
        fb_result = conn.execute(
            text(
                "SELECT trace_id, value FROM assessments WHERE assessment_type = 'feedback'"
            )
        )
        fb_map = {
            row.trace_id: int(row.value)
            for row in fb_result
            if row.value in ["1", "-1"]
        }

    df = df.sort_values("timestamp", ascending=False).head(limit)
    logs = []
    for _, row in df.iterrows():
        fb_score = fb_map.get(row["request_id"])
        fb_status = None
        if fb_score == 1:
            fb_status = "positive"
        elif fb_score == -1:
            fb_status = "negative"

        logs.append(
            {
                "id": row["request_id"],
                "timestamp": row["timestamp"].strftime("%Y-%m-%d %H:%M:%S"),
                "model": row["model"],
                "scenario": row["scenario"],
                "latency": int(row["latency"]) if not pd.isna(row["latency"]) else 0,
                "tokens": int(row["tokens_input"] + row["tokens_output"]),
                "status": "error" if row["status"] != "OK" else "success",
                "errorType": row["status"] if row["status"] != "OK" else None,
                "feedback": fb_status,
            }
        )
    return logs
