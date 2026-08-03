from __future__ import annotations

import httpx

from app.config import Settings
from app.models import WeatherResult

# WMO weather interpretation codes, as documented by Open-Meteo.
# https://open-meteo.com/en/docs
_WEATHER_CODE_DESCRIPTIONS: dict[int, str] = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    56: "Light freezing drizzle",
    57: "Dense freezing drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    66: "Light freezing rain",
    67: "Heavy freezing rain",
    71: "Slight snow fall",
    73: "Moderate snow fall",
    75: "Heavy snow fall",
    77: "Snow grains",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    85: "Slight snow showers",
    86: "Heavy snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm with slight hail",
    99: "Thunderstorm with heavy hail",
}


def describe_weather_code(code: int) -> str:
    """Pure mapping from a WMO weather_code to a human-readable string."""
    return _WEATHER_CODE_DESCRIPTIONS.get(code, "Unknown conditions")


async def get_current_weather(
    client: httpx.AsyncClient, latitude: float, longitude: float, settings: Settings
) -> WeatherResult:
    """Fetch current weather from Open-Meteo. Never raises -- any network,
    HTTP, or parsing failure is captured into ``WeatherResult.error`` so the
    caller can degrade gracefully instead of failing the whole request.
    """
    params: dict[str, str | float] = {
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,wind_speed_10m,weather_code",
    }
    try:
        response = await client.get(
            settings.open_meteo_weather_url,
            params=params,
            timeout=settings.http_timeout_seconds,
        )
        response.raise_for_status()
        current = response.json()["current"]
        weather_code = int(current["weather_code"])
        return WeatherResult(
            temperature_c=current["temperature_2m"],
            wind_speed_kmh=current["wind_speed_10m"],
            weather_code=weather_code,
            description=describe_weather_code(weather_code),
        )
    except httpx.HTTPError as exc:
        return WeatherResult(error=f"Weather service unavailable: {exc}")
    except (KeyError, TypeError, ValueError) as exc:
        return WeatherResult(error=f"Weather service returned unexpected data: {exc}")
