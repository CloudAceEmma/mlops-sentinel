import datetime
import os

import pandas as pd
from fpdf import FPDF
from fpdf.enums import XPos, YPos


class PDFReport(FPDF):
    def __init__(self):
        super().__init__()
        # Add custom font variants if available
        font_path_r = os.path.join("fonts", "arial.ttf")
        font_path_b = os.path.join("fonts", "arialbd.ttf")
        font_path_i = os.path.join("fonts", "ariali.ttf")
        font_path_bi = os.path.join("fonts", "arialbi.ttf")

        self.has_custom_font = False

        if os.path.exists(font_path_r):
            self.add_font("Arial", "", font_path_r, uni=True)
            self.has_custom_font = True

        if os.path.exists(font_path_b):
            self.add_font("Arial", "B", font_path_b, uni=True)

        if os.path.exists(font_path_i):
            self.add_font("Arial", "I", font_path_i, uni=True)

        if os.path.exists(font_path_bi):
            self.add_font("Arial", "BI", font_path_bi, uni=True)

    def header(self):
        if self.has_custom_font:
            self.set_font("Arial", "B", 16)
        else:
            self.set_font("Helvetica", "B", 16)

        self.cell(
            0,
            10,
            "MLOps Sentinel Report",
            new_x=XPos.LMARGIN,
            new_y=YPos.NEXT,
            align="L",
        )
        self.ln(5)
        if self.has_custom_font:
            self.set_font("Arial", "I", 10)
        else:
            self.set_font("Helvetica", "I", 10)
        self.set_text_color(100, 100, 100)
        self.cell(
            0,
            10,
            "Automated Performance Analysis",
            new_x=XPos.LMARGIN,
            new_y=YPos.NEXT,
            align="L",
        )
        self.ln(20)
        # Line break
        self.set_draw_color(200, 200, 200)
        self.line(10, 25, 200, 25)

    def footer(self):
        self.set_y(-15)
        if self.has_custom_font:
            self.set_font("Arial", "I", 8)
        else:
            self.set_font("Helvetica", "I", 8)
        self.set_text_color(128, 128, 128)
        self.cell(
            0,
            10,
            f'Page {self.page_no()}/{{nb}} - Generated on {datetime.datetime.now().strftime("%Y-%m-%d %H:%M")}',
            new_x=XPos.RIGHT,
            new_y=YPos.TOP,
            align="C",
        )


def generate_performance_report(
    report_id: str, report_type: str, time_series_data: list, model_stats: list
):
    pdf = PDFReport()
    pdf.alias_nb_pages()
    pdf.add_page()

    # Title Section
    if pdf.has_custom_font:
        pdf.set_font("Arial", "B", 20)
    else:
        pdf.set_font("Helvetica", "B", 20)
    pdf.set_text_color(0, 51, 102)  # Dark Blue
    pdf.cell(
        0,
        15,
        f"{report_type} Performance Summary",
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
        align="L",
    )
    pdf.ln(5)

    # 1. Executive Summary
    pdf.set_fill_color(249, 250, 251)  # Very light gray
    pdf.rect(10, pdf.get_y(), 190, 30, "F")

    if pdf.has_custom_font:
        pdf.set_font("Arial", "B", 12)
    else:
        pdf.set_font("Helvetica", "B", 12)
    pdf.set_text_color(0, 0, 0)
    pdf.cell(
        0, 10, "  1. Executive Summary", new_x=XPos.LMARGIN, new_y=YPos.NEXT, align="L"
    )
    if pdf.has_custom_font:
        pdf.set_font("Arial", "", 10)
    else:
        pdf.set_font("Helvetica", "", 10)

    total_requests = (
        sum(d["requests"] for d in time_series_data) if time_series_data else 0
    )
    total_errors = sum(d["errors"] for d in time_series_data) if time_series_data else 0
    error_rate = (total_errors / total_requests * 100) if total_requests > 0 else 0

    summary_text = (
        f"This report covers the {report_type.lower()} performance of the LLM deployment. "
        f"A total of {total_requests} requests were processed with an overall error rate of {error_rate:.2f}%. "
    )
    pdf.set_x(12)  # Indent slightly
    pdf.multi_cell(186, 6, summary_text)
    pdf.ln(10)

    # 2. Model Performance Table
    if pdf.has_custom_font:
        pdf.set_font("Arial", "B", 12)
    else:
        pdf.set_font("Helvetica", "B", 12)
    pdf.cell(
        0,
        10,
        "2. Model Performance Breakdown",
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
        align="L",
    )
    pdf.ln(2)

    # Table Header
    if pdf.has_custom_font:
        pdf.set_font("Arial", "B", 10)
    else:
        pdf.set_font("Helvetica", "B", 10)
    pdf.set_fill_color(224, 242, 254)  # Light Blue
    pdf.set_draw_color(180, 180, 180)

    col_widths = [70, 30, 40, 30]  # Model, Calls, Latency, Error%
    headers = ["Model", "Total Calls", "Avg Latency", "Error %"]

    for i, h in enumerate(headers):
        pdf.cell(
            col_widths[i],
            10,
            h,
            border=1,
            new_x=XPos.RIGHT,
            new_y=YPos.TOP,
            align="C",
            fill=True,
        )
    pdf.ln()

    # Table Rows
    if pdf.has_custom_font:
        pdf.set_font("Arial", "", 10)
    else:
        pdf.set_font("Helvetica", "", 10)
    for model in model_stats:
        # First cell goes to right
        pdf.cell(
            col_widths[0],
            10,
            f"  {str(model['model'])}",
            border=1,
            new_x=XPos.RIGHT,
            new_y=YPos.TOP,
        )
        pdf.cell(
            col_widths[1],
            10,
            str(model["totalCalls"]),
            border=1,
            new_x=XPos.RIGHT,
            new_y=YPos.TOP,
            align="C",
        )
        pdf.cell(
            col_widths[2],
            10,
            f"{model['avgLatency']:.0f} ms",
            border=1,
            new_x=XPos.RIGHT,
            new_y=YPos.TOP,
            align="C",
        )

        # Color code error rate
        err = model["errorRate"] * 100
        if err > 5:
            pdf.set_text_color(220, 38, 38)  # Red

        pdf.cell(
            col_widths[3],
            10,
            f"{err:.1f}%",
            border=1,
            new_x=XPos.LMARGIN,
            new_y=YPos.NEXT,
            align="C",
        )
        pdf.set_text_color(0, 0, 0)  # Reset
        # pdf.ln() is handled by new_y=YPos.NEXT in last cell

    pdf.ln(10)

    # 3. Time Series Trends
    if pdf.has_custom_font:
        pdf.set_font("Arial", "B", 12)
    else:
        pdf.set_font("Helvetica", "B", 12)
    pdf.cell(0, 10, "3. Traffic Trends", new_x=XPos.LMARGIN, new_y=YPos.NEXT, align="L")
    if pdf.has_custom_font:
        pdf.set_font("Arial", "", 10)
    else:
        pdf.set_font("Helvetica", "", 10)

    if time_series_data:
        peak = max(time_series_data, key=lambda x: x["requests"])
        avg = total_requests // len(time_series_data)
        pdf.multi_cell(
            0,
            6,
            f"Peak traffic occurred on {peak['timestamp']} with {peak['requests']} requests. "
            f"The average daily volume is {avg} requests.",
        )
    else:
        pdf.multi_cell(0, 6, "No time series data available for analysis.")

    # Save
    filename = f"{report_id}_{report_type.replace(' ', '_')}.pdf"
    output_path = os.path.join("reports_storage", filename)

    # Ensure dir exists
    os.makedirs("reports_storage", exist_ok=True)

    pdf.output(output_path)

    # Return file info
    return {
        "id": report_id,
        "name": f"{report_type} Performance Report",
        "date": datetime.datetime.now().strftime("%b %d, %Y"),
        "type": report_type,
        "size": f"{os.path.getsize(output_path) / 1024:.1f} KB",
        "status": "Ready",
        "file_path": output_path,
    }
