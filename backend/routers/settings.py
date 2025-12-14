from fastapi import APIRouter
from sqlalchemy import text

from core.database import engine
from schemas import Settings

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("")
async def get_settings():
    """Get global settings."""
    with engine.connect() as conn:
        result = conn.execute(text("SELECT key, value FROM settings"))
        settings_dict = {row.key: row.value for row in result}

    return {
        "report_recipients": settings_dict.get(
            "report_recipients", "admin@mlops-sentinel.com"
        ),
        "smtp_host": settings_dict.get("smtp_host", ""),
        "smtp_port": settings_dict.get("smtp_port", ""),
        "smtp_user": settings_dict.get("smtp_user", ""),
        "smtp_password": settings_dict.get("smtp_password", ""),
        "slack_webhook": settings_dict.get("slack_webhook", ""),
    }


@router.put("")
async def update_settings(settings: Settings):
    """Update global settings."""
    with engine.begin() as conn:
        for key, value in settings.model_dump().items():
            conn.execute(
                text(
                    """
                INSERT INTO settings (key, value) VALUES (:key, :value)
                ON CONFLICT(key) DO UPDATE SET value = :value
            """
                ),
                {"key": key, "value": value},
            )
    return settings
