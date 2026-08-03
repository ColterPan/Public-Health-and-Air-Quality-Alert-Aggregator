from __future__ import annotations

from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, Field


class LocationSource(StrEnum):
    BROWSER = "browser"
    IP = "ip"
    FALLBACK = "fallback"


class LocationInfo(BaseModel):
    latitude: float
    longitude: float
    source: LocationSource
    city: str | None = None
    is_fallback: bool = False


class WeatherResult(BaseModel):
    temperature_c: float | None = None
    wind_speed_kmh: float | None = None
    weather_code: int | None = None
    description: str | None = None
    error: str | None = None


class AirQualityResult(BaseModel):
    us_aqi: int | None = None
    european_aqi: int | None = None
    pm2_5: float | None = None
    pm10: float | None = None
    ozone: float | None = None
    category: str | None = None
    category_color: str | None = None
    error: str | None = None


class AlertLevel(StrEnum):
    OK = "ok"
    CAUTION = "caution"
    WARNING = "warning"


class AlertResult(BaseModel):
    level: AlertLevel
    reasons: list[str] = Field(default_factory=list)


class ConditionsResponse(BaseModel):
    location: LocationInfo
    weather: WeatherResult
    air_quality: AirQualityResult
    alert: AlertResult
    partial: bool
    fetched_at: datetime


class LocationSearchResult(BaseModel):
    name: str
    country: str | None = None
    admin1: str | None = None
    latitude: float
    longitude: float


class LocationSearchResponse(BaseModel):
    results: list[LocationSearchResult] = Field(default_factory=list)
    error: str | None = None
