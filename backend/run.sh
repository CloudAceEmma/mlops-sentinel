#!/bin/bash
set -euo pipefail

# --- Configuration defaults ---
# Use environment variables if set, otherwise default
export MLFLOW_PORT=${MLFLOW_PORT:-5000}
export API_PORT=${API_PORT:-8000}
export DATABASE_URL=${DATABASE_URL:-"sqlite:///mlflow.db"}

# --- Cleanup Trap ---
# Ensures background processes (MLflow) are killed when script exits
cleanup() {
    echo ""
    echo "🛑 Shutting down services..."
    kill $(jobs -p) 2>/dev/null || true
    echo "✅ Shutdown complete."
}
trap cleanup EXIT INT TERM

echo "=================================================="
echo "   🚀 MLOps Sentinel Dev Runner"
echo "=================================================="
echo "   📂 Database: $DATABASE_URL"
echo "   📊 MLflow:   http://127.0.0.1:$MLFLOW_PORT"
echo "   ⚡ API:      http://127.0.0.1:$API_PORT"
echo "=================================================="

# --- 1. Start MLflow Server (Background) ---
# We use 'uv run' to ensure it uses the project's virtualenv dependencies (including psycopg2)
uv run mlflow server \
    --backend-store-uri "$DATABASE_URL" \
    --port "$MLFLOW_PORT" \
    --host 0.0.0.0 \
    --workers 1 \
    2>&1 | sed "s/^/[MLflow] /" &

# Wait briefly for DB lock acquisition / startup
sleep 2

# --- 2. Start FastAPI Backend (Background to allow parallel wait) ---
uv run uvicorn main:app \
    --reload \
    --host 0.0.0.0 \
    --port "$API_PORT" \
    2>&1 | sed "s/^/[API]    /" &

# --- 3. Wait for processes ---
# Waits for any process to exit. If one crashes, the script exits (and triggers cleanup).
wait -n
exit $?