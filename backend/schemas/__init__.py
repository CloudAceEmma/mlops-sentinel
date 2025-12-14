from typing import List, Optional

from pydantic import BaseModel


class AlertRuleBase(BaseModel):
    name: str
    metric: str
    threshold: float
    condition: str
    enabled: bool = True
    channels: list[str]
    severity: str = "warning"


class AlertRuleCreate(AlertRuleBase):
    pass


class AlertRule(AlertRuleBase):
    id: str


class Settings(BaseModel):
    report_recipients: str
    smtp_host: str = ""
    smtp_port: str = ""
    smtp_user: str = ""
    smtp_password: str = ""
    slack_webhook: str = ""


class Feedback(BaseModel):
    score: int  # 1 for positive, -1 for negative
