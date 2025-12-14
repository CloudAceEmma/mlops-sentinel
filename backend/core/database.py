import json
import os

from sqlalchemy import create_engine, event, inspect, text

# 1. Read from Env (Default to SQLite if not set)
DB_URL = os.getenv("DATABASE_URL", "sqlite:///mlflow.db")

# 2. Configure Engine based on DB Type
connect_args = {}

if DB_URL.startswith("sqlite"):
    connect_args = {
        "check_same_thread": False,  # Needed for FastAPI threading with SQLite
        "timeout": 30,  # Prevent locking errors
    }

engine = create_engine(DB_URL, connect_args=connect_args)

# 3. Apply SQLite-specific optimizations (WAL Mode) ONLY for SQLite
if DB_URL.startswith("sqlite"):

    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.close()


def init_db():
    """Create tables for Alerts and Reports if they don't exist."""
    with engine.connect() as conn:
        # We use raw SQL for simplicity without setting up a full ORM model definition in this prototype

        # 1. Alert Rules Table
        # Store channels as JSON string
        conn.execute(
            text(
                """
            CREATE TABLE IF NOT EXISTS alert_rules (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                metric TEXT NOT NULL,
                threshold REAL NOT NULL,
                condition TEXT NOT NULL,
                enabled BOOLEAN NOT NULL DEFAULT 1,
                channels TEXT NOT NULL
            )
        """
            )
        )

        # 2. Generated Reports Table
        conn.execute(
            text(
                """
            CREATE TABLE IF NOT EXISTS reports (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                date TEXT NOT NULL,
                type TEXT NOT NULL,
                size TEXT,
                status TEXT NOT NULL,
                file_path TEXT
            )
        """
            )
        )

        # 3. Alert Logs (History of fired alerts)
        conn.execute(
            text(
                """
            CREATE TABLE IF NOT EXISTS alert_history (
                id TEXT PRIMARY KEY,
                rule_id TEXT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                value REAL,
                message TEXT,
                FOREIGN KEY(rule_id) REFERENCES alert_rules(id)
            )
        """
            )
        )

        # 4. Settings Table
        conn.execute(
            text(
                """
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
        """
            )
        )

        # Migration: Add severity to alert_rules if it doesn't exist
        try:
            conn.execute(
                text(
                    "ALTER TABLE alert_rules ADD COLUMN severity TEXT DEFAULT 'warning'"
                )
            )
        except Exception:
            # Column likely exists
            pass

        conn.commit()
