# MLOps Sentinel

MLOps Sentinel is a comprehensive monitoring and observability dashboard for LLM (Large Language Model) deployments. It provides real-time insights into model performance, token usage, latency, and error rates, helping teams maintain reliability and cost-efficiency in production environments.

## 🚀 Features

*   **Real-time Dashboard**: Visualize key metrics like Request Volume, Average Latency (P50/P90), Error Rates, and Token Consumption.
*   **Deep Analysis**: Drill down into performance by Model (e.g., GPT-4 vs. Claude) or Scenario (e.g., Chat vs. Code Generation).
*   **Alerting System**: Configure custom alert rules based on metric thresholds. Supports notifications via Email (SMTP) and Slack.
*   **Automated Reporting**: Generate and schedule PDF performance reports (Daily/Weekly) for stakeholders.
*   **Feedback Loop**: Track user feedback (Positive/Negative) alongside log entries to assess generation quality.
*   **Architecture Agnostic**: Designed to sit alongside existing MLflow deployments, reading trace data while managing its own configuration state.

## 🛠️ Tech Stack

### Backend
*   **Framework**: FastAPI (Python)
*   **Database**: SQLite (Metadata & Config), MLflow (Trace Data Source)
*   **Services**:
    *   `AlertService`: Real-time threshold evaluation.
    *   `PDFService`: Report generation using `fpdf2`.
    *   `NotificationService`: SMTP and Slack integration.
*   **Tooling**: `uv` for dependency management, `pytest` for testing.

### Frontend
*   **Framework**: React (Vite)
*   **Styling**: Tailwind CSS
*   **Visualization**: Recharts
*   **Icons**: Lucide React

## 📋 Prerequisites

*   **Python**: 3.13+
*   **Node.js**: 18+
*   **uv**: Python package manager (Recommended)

## ⚡ Quick Start

### 1. Backend Setup

Navigate to the backend directory and run the service. The included `run.sh` script handles the MLflow server and FastAPI app startup.

```bash
cd backend

# Install dependencies and run
./run.sh
```

The backend API will be available at `http://localhost:8000`.
The MLflow UI (mock/proxy) will be available at `http://localhost:5000`.

### 2. Frontend Setup

Open a new terminal, navigate to the frontend directory, install dependencies, and start the development server.

```bash
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```

The dashboard will be accessible at `http://localhost:3000`.

## 📡 Usage: Instrumenting Your App

To start sending metrics to MLOps Sentinel, instrument your LLM application code using `mlflow`.

**Note:** The **Experiment Name** you set in MLflow corresponds to the **Scenario** name in the Sentinel Dashboard analysis.

```python
import os
import google.genai as genai
import mlflow
from dotenv import load_dotenv

def main():
    load_dotenv()

    # 1. Point MLflow to the Sentinel Backend
    mlflow.set_tracking_uri("http://localhost:5000")

    # 2. Set the Experiment Name (This appears as "Scenario" in the Dashboard)
    mlflow.set_experiment("Customer Support Chatbot")

    # 3. Enable Autologging (e.g., for Gemini, OpenAI, etc.)
    mlflow.gemini.autolog()

    # 4. Run your LLM calls normally
    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    response = client.models.generate_content(
        model="gemini-2.5-pro", 
        contents="The opposite of hot is"
    )
    print(response.text)

if __name__ == "__main__":
    main()
```

## ⚙️ Configuration

### Database
The application uses a local SQLite database (`backend/mlflow.db`) by default. This handles both the "mock" MLflow trace data and the Sentinel application state (Alert Rules, Reports, Settings).

### Notification Channels
To enable Email and Slack notifications for alerts and reports:
1.  Go to the **Alerts** tab in the dashboard.
2.  Click **Channel Settings**.
3.  Enter your SMTP credentials (Host, Port, User, Password) and/or Slack Webhook URL.

## 🧪 Testing

The backend includes a suite of unit tests covering data integrity, API endpoints, and service logic.

```bash
cd backend
uv run -m pytest
```

## 📂 Project Structure

```
mlops-sentinel/
├── backend/
│   ├── core/           # Database connection and config
│   ├── routers/        # FastAPI route definitions (Alerts, Logs, Reports, etc.)
│   ├── schemas/        # Pydantic data models
│   ├── services/       # Business logic (Data processing, PDF gen, Notifications)
│   ├── tests/          # Pytest suite
│   ├── main.py         # App entry point & background tasks
│   └── run.sh          # Startup script
└── frontend/
    ├── src/
    ├── components/     # React UI components (Dashboard, Analysis, Alerts...)
    ├── services/       # API client wrapper
    ├── types.ts        # TypeScript definitions
    └── ...
```

## 📄 License

This project is open-source and available under the MIT License.
