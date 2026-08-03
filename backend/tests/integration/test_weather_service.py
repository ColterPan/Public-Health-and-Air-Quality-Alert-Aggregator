from __future__ import annotations

import httpx
import pytest
import respx

from app.config import Settings
from app.services.weather import describe_weather_code, get_current_weather

WEATHER_URL = "https://api.open-meteo.com/v1/forecast"


async def test_get_current_weather_success(respx_mock: respx.MockRouter, test_settings: Settings) -> None:
    respx_mock.get(WEATHER_URL).mock(
        return_value=httpx.Response(
            200, json={"current": {"temperature_2m": 28.5, "wind_speed_10m": 12.3, "weather_code": 61}}
        )
    )
    async with httpx.AsyncClient() as client:
        result = await get_current_weather(client, 1.35, 103.82, test_settings)

    assert result.error is None
    assert result.temperature_c == 28.5
    assert result.wind_speed_kmh == 12.3
    assert result.weather_code == 61
    assert result.description == "Slight rain"


async def test_get_current_weather_http_error_degrades_gracefully(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(WEATHER_URL).mock(return_value=httpx.Response(500))
    async with httpx.AsyncClient() as client:
        result = await get_current_weather(client, 1.35, 103.82, test_settings)

    assert result.error is not None
    assert result.temperature_c is None


async def test_get_current_weather_timeout_degrades_gracefully(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(WEATHER_URL).mock(side_effect=httpx.TimeoutException("timed out"))
    async with httpx.AsyncClient() as client:
        result = await get_current_weather(client, 1.35, 103.82, test_settings)

    assert result.error is not None


async def test_get_current_weather_malformed_json_degrades_gracefully(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(WEATHER_URL).mock(return_value=httpx.Response(200, json={"unexpected": "shape"}))
    async with httpx.AsyncClient() as client:
        result = await get_current_weather(client, 1.35, 103.82, test_settings)

    assert result.error is not None


@pytest.mark.parametrize(
    "code,expected",
    [
        (0, "Clear sky"),
        (3, "Overcast"),
        (45, "Fog"),
        (55, "Dense drizzle"),
        (57, "Dense freezing drizzle"),
        (65, "Heavy rain"),
        (67, "Heavy freezing rain"),
        (75, "Heavy snow fall"),
        (77, "Snow grains"),
        (82, "Violent rain showers"),
        (86, "Heavy snow showers"),
        (99, "Thunderstorm with heavy hail"),
        (12345, "Unknown conditions"),
    ],
)
def test_describe_weather_code(code: int, expected: str) -> None:
    assert describe_weather_code(code) == expected
