import datetime
import os

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy import text

from core.database import engine
from services.data_service import calculate_model_stats, calculate_timeseries_data
from services.pdf_service import generate_performance_report

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("")
async def get_reports():
    """Fetch generated reports from DB."""
    with engine.connect() as conn:
        result = conn.execute(text("SELECT * FROM reports ORDER BY date DESC"))
        reports = []
        for row in result:
            r = dict(row._mapping)
            reports.append(r)
    return reports


@router.post("/generate")
async def trigger_report_generation(type: str = "On-Demand"):
    """Trigger PDF generation."""
    try:
        # Fetch Data
        ts_data = await calculate_timeseries_data()
        model_stats = await calculate_model_stats()

        # ID
        report_id = f"REP-{datetime.datetime.now().strftime('%Y%m%d-%H%M%S')}"

        # Generate PDF
        report_meta = generate_performance_report(report_id, type, ts_data, model_stats)

        # Save to DB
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

        return report_meta
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/download/{report_id}")
async def download_report(report_id: str):
    """Download a specific report."""
    with engine.connect() as conn:
        result = conn.execute(
            text("SELECT file_path, name FROM reports WHERE id = :id"),
            {"id": report_id},
        ).fetchone()

    if not result:
        raise HTTPException(status_code=404, detail="Report not found")

    path = result.file_path
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="File missing from storage")

    return FileResponse(
        path, media_type="application/pdf", filename=os.path.basename(path)
    )
