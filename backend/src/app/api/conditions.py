from __future__ import annotations

import asyncio
from datetime import UTC, datetime

import httpx
from fastapi import APIRouter, Depends, Query, Request

from app.cache import TTLCache, cache_key
from app.config import Settings, get_settings
from app.models import ConditionsResponse
from app.services.air_quality import get_current_air_quality
from app.services.alerts import evaluate_alert
from app.services.geolocation import resolve_location
from app.services.weather import get_current_weather

router = APIRouter()


def get_http_client(request: Request) -> httpx.AsyncClient:
    client: httpx.AsyncClient = request.app.state.http_client
    return client


def get_cache(request: Request) -> TTLCache:
    cache: TTLCache = request.app.state.cache
    return cache


@router.get("/api/conditions", response_model=ConditionsResponse)
async def get_conditions(
    lat: float | None = Query(default=None, ge=-90, le=90),
    lon: float | None = Query(default=None, ge=-180, le=180),
    settings: Settings = Depends(get_settings),
    client: httpx.AsyncClient = Depends(get_http_client),
    cache: TTLCache = Depends(get_cache),
) -> ConditionsResponse:
    """Aggregate current weather + air quality for the resolved location and
    evaluate whether an alert should be shown.

    Always returns 200 for upstream data failures (never 500/502) -- a failed
    weather/air-quality fetch degrades the response (``partial=True``,
    per-field ``error`` set) rather than failing the whole request, so the
    frontend always has something to render. Only a genuinely invalid client
    request (out-of-range lat/lon) produces a non-200 response, via FastAPI's
    automatic query validation.
    """
    location = await resolve_location(client, lat, lon, settings)

    key = cache_key(location.latitude, location.longitude)
    cached = cache.get(key)
    if cached is not None:
        return cached

    weather_result, air_quality_result = await asyncio.gather(
        get_current_weather(client, location.latitude, location.longitude, settings),
        get_current_air_quality(client, location.latitude, location.longitude, settings),
    )

    alert = evaluate_alert(
        air_quality_result.us_aqi,
        weather_result.weather_code,
        weather_result.wind_speed_kmh,
        settings,
    )

    response = ConditionsResponse(
        location=location,
        weather=weather_result,
        air_quality=air_quality_result,
        alert=alert,
        partial=bool(weather_result.error or air_quality_result.error),
        fetched_at=datetime.now(UTC),
    )
    cache.set(key, response)
    return response
