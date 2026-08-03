from __future__ import annotations

import httpx

from app.config import Settings
from app.models import AirQualityResult

# EPA US AQI category breakpoints. https://www.airnow.gov/aqi/aqi-basics/
# Ordered (lower_bound_inclusive, category, color); checked from the top down.
_US_AQI_CATEGORIES: list[tuple[int, str, str]] = [
    (301, "Hazardous", "maroon"),
    (201, "Very Unhealthy", "purple"),
    (151, "Unhealthy", "red"),
    (101, "Unhealthy for Sensitive Groups", "orange"),
    (51, "Moderate", "yellow"),
    (0, "Good", "green"),
]


def classify_us_aqi(us_aqi: int) -> tuple[str, str]:
    """Pure mapping from a US AQI value to (category name, color)."""
    for lower_bound, category, color in _US_AQI_CATEGORIES:
        if us_aqi >= lower_bound:
            return category, color
    # us_aqi < 0 is not a valid AQI value, but fail safe rather than raise.
    return "Good", "green"


async def get_current_air_quality(
    client: httpx.AsyncClient, latitude: float, longitude: float, settings: Settings
) -> AirQualityResult:
    """Fetch current air quality from Open-Meteo. Never raises -- any network,
    HTTP, or parsing failure is captured into ``AirQualityResult.error`` so the
    caller can degrade gracefully instead of failing the whole request.
    """
    params: dict[str, str | float] = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "us_aqi,european_aqi,pm2_5,pm10,ozone",
    }
    try:
        response = await client.get(
            settings.open_meteo_air_quality_url,
            params=params,
            timeout=settings.http_timeout_seconds,
        )
        response.raise_for_status()
        current = response.json()["current"]
        us_aqi = current.get("us_aqi")
        category, color = classify_us_aqi(int(us_aqi)) if us_aqi is not None else (None, None)
        return AirQualityResult(
            us_aqi=us_aqi,
            european_aqi=current.get("european_aqi"),
            pm2_5=current.get("pm2_5"),
            pm10=current.get("pm10"),
            ozone=current.get("ozone"),
            category=category,
            category_color=color,
        )
    except httpx.HTTPError as exc:
        return AirQualityResult(error=f"Air quality service unavailable: {exc}")
    except (KeyError, TypeError, ValueError) as exc:
        return AirQualityResult(error=f"Air quality service returned unexpected data: {exc}")
