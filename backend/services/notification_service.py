import os
import smtplib
from email.mime.application import MIMEApplication
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

import httpx
from sqlalchemy import text

from core.database import engine


def get_setting(key, default=None):
    with engine.connect() as conn:
        result = conn.execute(
            text("SELECT value FROM settings WHERE key = :key"), {"key": key}
        ).fetchone()
        return result.value if result else default


def send_email(to_emails, subject, body, attachment_path=None):
    smtp_host = get_setting("smtp_host")
    smtp_port = get_setting("smtp_port")
    smtp_user = get_setting("smtp_user")
    smtp_password = get_setting("smtp_password")
    from_email = get_setting("smtp_from", smtp_user)

    if not (smtp_host and smtp_port and smtp_user and smtp_password):
        print(
            f"[NOTIFICATION] Email configuration missing. Would have sent email to {to_emails}: {subject}"
        )
        return False

    if isinstance(to_emails, str):
        to_emails = [e.strip() for e in to_emails.split(",")]

    msg = MIMEMultipart()
    msg["From"] = from_email
    msg["To"] = ", ".join(to_emails)
    msg["Subject"] = subject
    msg.attach(MIMEText(body, "plain"))

    if attachment_path and os.path.exists(attachment_path):
        with open(attachment_path, "rb") as f:
            part = MIMEApplication(f.read(), Name=os.path.basename(attachment_path))
        part["Content-Disposition"] = (
            f'attachment; filename="{os.path.basename(attachment_path)}"'
        )
        msg.attach(part)

    try:
        with smtplib.SMTP(smtp_host, int(smtp_port)) as server:
            server.starttls()
            server.login(smtp_user, smtp_password)
            server.send_message(msg)
        print(f"[NOTIFICATION] Email sent to {to_emails}")
        return True
    except Exception as e:
        print(f"[NOTIFICATION] Failed to send email: {e}")
        return False


def send_slack(message):
    webhook_url = get_setting("slack_webhook")

    if not webhook_url:
        print(
            f"[NOTIFICATION] Slack configuration missing. Would have posted: {message}"
        )
        return False

    try:
        response = httpx.post(webhook_url, json={"text": message})
        response.raise_for_status()
        print(f"[NOTIFICATION] Slack message sent.")
        return True
    except Exception as e:
        print(f"[NOTIFICATION] Failed to send Slack message: {e}")
        return False
