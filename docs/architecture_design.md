# MLOps Sentinel Architecture Design

## Overview
MLOps Sentinel is a monitoring and observability platform designed to track the performance of Machine Learning models in production. It provides real-time metrics, alert management, automated reporting, and log analysis.

## System Architecture

### High-Level Components

1.  **Frontend (UI)**
    - **Tech Stack:** React, TypeScript, Vite.
    - **Responsibility:**
        - Visualizes time-series data and statistics.
        - Provides interfaces for managing alerts and settings.
        - Displays logs and report history.
    - **Communication:** Consumes the Backend API via HTTP (REST).

2.  **Backend (API & Logic)**
    - **Tech Stack:** Python, FastAPI.
    - **Responsibility:**
        - Exposes RESTful API endpoints.
        - Orchestrates data processing (`calculate_timeseries_data`, `calculate_model_stats`).
        - Manages business logic for alerting and reporting.
        - Handles background tasks (Report scheduling, Alert checking).
    - **Key Modules:**
        - `routers/`: Endpoint definitions (Metrics, Alerts, Reports, Logs, Settings).
        - `services/`: Core logic (Data processing, PDF generation, Notification sending).
        - `core/`: Database connection and schema definitions.

3.  **Database (Storage)**
    - **Tech Stack:** SQLite (`mlflow.db`).
    - **Responsibility:**
        - Stores configuration (Alert Rules, Settings).
        - Stores generated artifacts metadata (Reports).
        - Stores logs and trace data (assumed to be shared with MLflow or similar logger).
    - **Schema:**
        - `alert_rules`: Rules for triggering notifications.
        - `reports`: Metadata for generated PDF reports.
        - `alert_history`: Log of triggered alerts.
        - `settings`: Global application configuration.
        - `assessments`: Stores user feedback (used in Logs API).

### Data Flow

#### 1. Metric Retrieval & Visualization
- **Source:** Raw logs/traces (via `get_trace_level_df` in `data_service`).
- **Processing:** Backend aggregates raw data into time-series points or stats.
- **Consumption:** Frontend calls `/api/timeseries` or `/api/stats/*` to render charts.

#### 2. Alerting System
- **Configuration:** User defines rules via Frontend -> `POST /api/alerts`.
- **Evaluation:** A background task (`run_alert_checker` in `main.py`) periodically checks metrics against defined rules.
- **Notification:** If a rule is breached, a notification is sent via configured channels (Email, Slack, etc.).

#### 3. Reporting
- **Trigger:** Scheduled (weekly) or On-Demand (via API).
- **Generation:** `pdf_service` generates a PDF summary of the metrics.
- **Storage:** PDF file is saved to disk; metadata is saved to the `reports` table.
- **Access:** User downloads the report via `/api/reports/download/{id}`.

## Directory Structure Overview

```
mlops-sentinel/
├── backend/
│   ├── main.py                 # App entry point & Background tasks
│   ├── core/
│   │   └── database.py         # DB connection & Table creation
│   ├── routers/                # API Route Handlers
│   ├── services/               # Business Logic
│   └── schemas/                # Pydantic Data Models
├── frontend/
│   ├── src/
│   │   ├── services/           # API Client (apiService.ts)
│   │   └── components/         # UI Components
└── docs/                       # Documentation (Architecture & API)
```

## Future Considerations
- **Authentication:** Currently open; needs auth for production.
- **Database:** SQLite is suitable for single-node/local; migrate to PostgreSQL for scale.
- **Async Workers:** Background tasks run in-process; consider Celery/Redis for robust task queuing.
