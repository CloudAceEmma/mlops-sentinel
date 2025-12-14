import os
import shutil

from services.pdf_service import generate_performance_report


def test_generate_pdf_real():
    # Test that the PDF generation code actually runs without error
    # and produces a file.

    report_id = "TEST-PDF"
    report_type = "Daily"

    ts_data = [{"timestamp": "Jan 01", "requests": 10, "errors": 1}]

    model_stats = [
        {"model": "gpt-4", "totalCalls": 10, "avgLatency": 100, "errorRate": 0.1}
    ]

    result = generate_performance_report(report_id, report_type, ts_data, model_stats)

    assert result["id"] == report_id
    assert os.path.exists(result["file_path"])
    assert result["status"] == "Ready"

    # Cleanup
    if os.path.exists(result["file_path"]):
        os.remove(result["file_path"])

    # Remove dir if empty
    try:
        os.rmdir("reports_storage")
    except:
        pass
