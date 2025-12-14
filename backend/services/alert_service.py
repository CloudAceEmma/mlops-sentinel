import datetime
import json
import uuid

from sqlalchemy import text

from core.database import engine


def get_active_rules():
    """Fetch enabled alert rules from DB."""
    with engine.connect() as conn:
        result = conn.execute(text("SELECT * FROM alert_rules WHERE enabled=1"))
        return [dict(row._mapping) for row in result]


def check_alerts(metrics):
    """
    Checks current metrics against active rules.
    metrics: dict of current values e.g. {'error_rate': 5.0, 'latency_p90': 1200, ...}
    """
    rules = get_active_rules()
    fired_alerts = []

    for rule in rules:
        metric_key = rule["metric"]
        current_value = metrics.get(metric_key)

        if current_value is None:
            continue

        threshold = rule["threshold"]
        condition = rule["condition"]

        is_triggered = False
        if condition == ">" and current_value > threshold:
            is_triggered = True
        elif condition == "<" and current_value < threshold:
            is_triggered = True

        if is_triggered:
            # Create alert record
            severity = rule.get("severity", "warning")
            alert = {
                "id": str(uuid.uuid4())[:8],
                "rule_id": rule["id"],
                "rule_name": rule["name"],
                "value": current_value,
                "message": f"[{severity.upper()}] Alert '{rule['name']}' triggered: {metric_key} is {current_value} ({condition} {threshold})",
                "timestamp": datetime.datetime.now().isoformat(),
            }
            log_alert(alert)
            fired_alerts.append(alert)

            # Send Notifications (Stub)
            channels = json.loads(rule["channels"])
            send_notifications(channels, alert)

    return fired_alerts


def log_alert(alert):
    """Persist fired alert to DB history."""
    with engine.begin() as conn:
        conn.execute(
            text(
                """
            INSERT INTO alert_history (id, rule_id, value, message, timestamp)
            VALUES (:id, :rule_id, :value, :message, :timestamp)
        """
            ),
            alert,
        )


from services.notification_service import send_email, send_slack


def send_notifications(channels, alert):
    """Send notifications via configured channels."""
    if "email" in channels:
        # Fetch recipients from settings or use a default
        with engine.connect() as conn:
            # We reuse the report recipients for alerts for simplicity in this prototype
            # In a real app, this might be a separate setting or per-rule configuration
            res = conn.execute(
                text("SELECT value FROM settings WHERE key='report_recipients'")
            ).fetchone()
            recipients = res.value if res else "admin@mlops-sentinel.com"

        send_email(recipients, f"ALERT: {alert['rule_name']}", alert["message"])

    if "slack" in channels:
        send_slack(alert["message"])
