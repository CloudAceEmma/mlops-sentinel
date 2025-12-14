import asyncio
from contextlib import asynccontextmanager
from datetime import datetime

from dateutil.tz import UTC
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from core.database import engine, init_db
from routers import alerts, logs, metrics, reports, settings
from services.alert_service import check_alerts
from services.data_service import (
    calculate_model_stats,
    calculate_timeseries_data,
    get_realtime_metrics,
)
from services.notification_service import send_email
from services.pdf_service import generate_performance_report


async def run_alert_checker():
    """Background loop to check alerts every minute."""
    while True:
        try:
            # Fetch real-time metrics (last 60 mins)
            # Increased window for demo purposes as data might be sparse/older
            metrics = get_realtime_metrics(window_minutes=60)
            if metrics:
                check_alerts(metrics)
        except Exception as e:
            print(f"Alert Checker Error: {e}")

        await asyncio.sleep(60)  # Check every minute


async def run_report_scheduler():
    """Background loop to check and generate scheduled reports."""
    while True:
        try:
            now = datetime.now(UTC)
            # Check if it's Monday (0) and 9 AM UTC
            if now.weekday() == 0 and now.hour == 9:
                # Check if report already exists for today
                today_str = now.strftime("%Y-%m-%d")
                with engine.connect() as conn:
                    result = conn.execute(
                        text(
                            "SELECT count(*) FROM reports WHERE date LIKE :date AND type = 'Weekly'"
                        ),
                        {"date": f"%{today_str}%"},
                    ).scalar()

                if result == 0:
                    print("[SCHEDULER] Generating Weekly Report...")
                    # Mocking the async call within the loop
                    # ideally we would call the function directly if it was async or wrap it
                    # Here we just trigger the logic directly
                    ts_data = await calculate_timeseries_data()
                    model_stats = await calculate_model_stats()
                    report_id = f"REP-{now.strftime('%Y%m%d-%H%M%S')}"
                    report_meta = generate_performance_report(
                        report_id, "Weekly", ts_data, model_stats
                    )

                    with engine.connect() as conn:
                        conn.execute(
                            text(
                                """
                            INSERT INTO reports (id, name, date, type, size, status, file_path)
                            VALUES (:id, :name, :date, :type, :size, :status, :file_path)
                        """
                            ),
                            report_meta,
                        )
                        conn.commit()

                    # Send Email
                    with engine.connect() as conn:
                        res = conn.execute(
                            text(
                                "SELECT value FROM settings WHERE key='report_recipients'"
                            )
                        ).fetchone()
                        if res:
                            send_email(
                                res.value,
                                f"Weekly MLOps Report - {today_str}",
                                "Please find the attached weekly performance report.",
                                attachment_path=report_meta["file_path"],
                            )

                    print(f"[SCHEDULER] Weekly Report {report_id} generated and sent.")

        except Exception as e:
            print(f"Report Scheduler Error: {e}")

        # Check every hour
        await asyncio.sleep(3600)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    # Start alert checker
    alert_task = asyncio.create_task(run_alert_checker())
    # Start report scheduler
    report_task = asyncio.create_task(run_report_scheduler())
    yield
    alert_task.cancel()
    report_task.cancel()


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,  # type: ignore
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(alerts.router)
app.include_router(reports.router)
app.include_router(metrics.router)
app.include_router(logs.router)
app.include_router(settings.router)


@app.get("/")
async def root():
    return {"message": "MLOps Sentinel Backend"}


if __name__ == "__main__":  # pragma: no cover
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
