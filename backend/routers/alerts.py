import json
import uuid

from fastapi import APIRouter, HTTPException
from sqlalchemy import text

from core.database import engine
from schemas import AlertRuleCreate

router = APIRouter(prefix="/api/alerts", tags=["alerts"])


@router.get("")
async def get_alerts():
    """Get all alert rules."""
    with engine.connect() as conn:
        result = conn.execute(text("SELECT * FROM alert_rules"))
        rules = []
        for row in result:
            r = dict(row._mapping)
            r["channels"] = json.loads(r["channels"])
            # Convert SQLite 1/0 to bool
            r["enabled"] = bool(r["enabled"])
            rules.append(r)
    return rules


@router.post("")
async def create_alert(rule: AlertRuleCreate):
    """Create a new alert rule."""
    rule_id = str(uuid.uuid4())
    with engine.begin() as conn:
        conn.execute(
            text(
                """
            INSERT INTO alert_rules (id, name, metric, threshold, condition, enabled, channels, severity)
            VALUES (:id, :name, :metric, :threshold, :condition, :enabled, :channels, :severity)
        """
            ),
            {
                "id": rule_id,
                "name": rule.name,
                "metric": rule.metric,
                "threshold": rule.threshold,
                "condition": rule.condition,
                "enabled": rule.enabled,
                "channels": json.dumps(rule.channels),
                "severity": rule.severity,
            },
        )
    return {**rule.model_dump(), "id": rule_id}


@router.put("/{rule_id}")
async def update_alert(rule_id: str, rule: AlertRuleCreate):
    """Update an existing alert rule."""
    with engine.begin() as conn:
        result = conn.execute(
            text(
                """
            UPDATE alert_rules 
            SET name = :name, 
                metric = :metric, 
                threshold = :threshold, 
                condition = :condition, 
                enabled = :enabled, 
                channels = :channels,
                severity = :severity
            WHERE id = :id
        """
            ),
            {
                "id": rule_id,
                "name": rule.name,
                "metric": rule.metric,
                "threshold": rule.threshold,
                "condition": rule.condition,
                "enabled": rule.enabled,
                "channels": json.dumps(rule.channels),
                "severity": rule.severity,
            },
        )

        if result.rowcount == 0:
            raise HTTPException(status_code=404, detail="Alert rule not found")

    return {**rule.model_dump(), "id": rule_id}


@router.delete("/{rule_id}")
async def delete_alert(rule_id: str):
    """Delete an alert rule."""
    with engine.begin() as conn:
        conn.execute(text("DELETE FROM alert_rules WHERE id = :id"), {"id": rule_id})
    return {"status": "success"}


@router.put("/{rule_id}/toggle")
async def toggle_alert(rule_id: str):
    """Toggle enabled status."""
    with engine.begin() as conn:
        # SQLite toggle logic
        conn.execute(
            text("UPDATE alert_rules SET enabled = NOT enabled WHERE id = :id"),
            {"id": rule_id},
        )
    return {"status": "success"}
