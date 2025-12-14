# MLOps Sentinel API Documentation

This document outlines the API endpoints available in the MLOps Sentinel backend. The backend is built using **FastAPI**.

## Base URL
Defaults to `http://localhost:8000` locally.

## Endpoints

### Metrics
Endpoints for retrieving performance metrics and statistics.

#### `GET /api/timeseries`
Retrieves time-series data for dashboard visualization.
- **Response:** JSON array of metric points.

#### `GET /api/stats/models`
Retrieves aggregated statistics per model.
- **Response:** JSON array of model statistics.

#### `GET /api/stats/scenarios`
Retrieves aggregated statistics per scenario.
- **Response:** JSON array of scenario statistics.

---

### Alerts
Manage alert rules for monitoring model performance.

#### `GET /api/alerts`
Get all configured alert rules.
- **Response:** Array of `AlertRule` objects.

#### `POST /api/alerts`
Create a new alert rule.
- **Body:** `AlertRuleCreate`
  ```json
  {
    "name": "High Latency",
    "metric": "latency",
    "threshold": 500,
    "condition": "above",
    "enabled": true,
    "channels": ["email"],
    "severity": "warning"
  }
  ```
- **Response:** The created `AlertRule` with generated `id`.

#### `PUT /api/alerts/{rule_id}`
Update an existing alert rule.
- **Path Parameter:** `rule_id` (string)
- **Body:** `AlertRuleCreate`
- **Response:** The updated `AlertRule`.

#### `DELETE /api/alerts/{rule_id}`
Delete an alert rule.
- **Path Parameter:** `rule_id` (string)
- **Response:** `{"status": "success"}`

#### `PUT /api/alerts/{rule_id}/toggle`
Toggle the enabled/disabled status of an alert rule.
- **Path Parameter:** `rule_id` (string)
- **Response:** `{"status": "success"}`

---

### Reports
Manage and generate performance reports.

#### `GET /api/reports`
List all generated reports stored in the database.
- **Response:** Array of report metadata objects.

#### `POST /api/reports/generate`
Trigger the generation of a new performance report.
- **Query Parameter:** `type` (default: "On-Demand")
- **Response:** Metadata of the generated report.

#### `GET /api/reports/download/{report_id}`
Download a specific report PDF.
- **Path Parameter:** `report_id` (string)
- **Response:** PDF file stream (`application/pdf`).

---

### Logs
Access execution logs and traces.

#### `GET /api/logs/recent`
Get recent execution logs.
- **Query Parameter:** `limit` (int, default: 20)
- **Response:** Array of log entries.
  ```json
  [
    {
      "id": "req-123",
      "timestamp": "2023-10-27 10:00:00",
      "model": "gpt-4",
      "scenario": "chatbot",
      "latency": 120,
      "tokens": 450,
      "status": "success",
      "errorType": null,
      "feedback": "positive"
    }
  ]
  ```

---

### Settings
Manage global application settings.

#### `GET /api/settings`
Get current global settings.
- **Response:** `Settings` object.

#### `PUT /api/settings`
Update global settings.
- **Body:** `Settings`
  ```json
  {
    "report_recipients": "admin@example.com",
    "smtp_host": "smtp.example.com",
    "smtp_port": "587",
    "smtp_user": "user",
    "smtp_password": "password",
    "slack_webhook": "https://hooks.slack.com/..."
  }
  ```
- **Response:** The updated `Settings` object.

## Data Models (Schemas)

### AlertRuleCreate
- `name`: string
- `metric`: string
- `threshold`: float
- `condition`: string
- `enabled`: boolean (default: true)
- `channels`: list[string]
- `severity`: string (default: "warning")

### Settings
- `report_recipients`: string
- `smtp_host`: string
- `smtp_port`: string
- `smtp_user`: string
- `smtp_password`: string
- `slack_webhook`: string
