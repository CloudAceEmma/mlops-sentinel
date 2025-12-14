from fastapi import APIRouter

from services.data_service import (
    calculate_model_stats,
    calculate_scenario_stats,
    calculate_timeseries_data,
)

router = APIRouter(prefix="/api", tags=["metrics"])


@router.get("/timeseries")
async def get_timeseries_data():
    return await calculate_timeseries_data()


@router.get("/stats/models")
async def get_model_stats():
    return await calculate_model_stats()


@router.get("/stats/scenarios")
async def get_scenario_stats():
    return await calculate_scenario_stats()
