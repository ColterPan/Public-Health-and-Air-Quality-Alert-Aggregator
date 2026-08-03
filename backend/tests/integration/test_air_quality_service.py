from __future__ import annotations

import httpx
import pytest
import respx

from app.config import Settings
from app.services.air_quality import classify_us_aqi, get_current_air_quality

AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"


async def test_get_current_air_quality_success(respx_mock: respx.MockRouter, test_settings: Settings) -> None:
    respx_mock.get(AIR_QUALITY_URL).mock(
        return_value=httpx.Response(
            200,
            json={
                "current": {
                    "us_aqi": 165,
                    "european_aqi": 80,
                    "pm2_5": 55.2,
                    "pm10": 70.1,
                    "ozone": 30.0,
                }
            },
        )
    )
    async with httpx.AsyncClient() as client:
        result = await get_current_air_quality(client, 1.35, 103.82, test_settings)

    assert result.error is None
    assert result.us_aqi == 165
    assert result.category == "Unhealthy"
    assert result.category_color == "red"


async def test_get_current_air_quality_null_us_aqi_does_not_crash(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(AIR_QUALITY_URL).mock(
        return_value=httpx.Response(
            200,
            json={
                "current": {
                    "us_aqi": None,
                    "european_aqi": None,
                    "pm2_5": None,
                    "pm10": None,
                    "ozone": None,
                }
            },
        )
    )
    async with httpx.AsyncClient() as client:
        result = await get_current_air_quality(client, 1.35, 103.82, test_settings)

    assert result.error is None
    assert result.us_aqi is None
    assert result.category is None
    assert result.category_color is None


async def test_get_current_air_quality_http_error_degrades_gracefully(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(AIR_QUALITY_URL).mock(return_value=httpx.Response(500))
    async with httpx.AsyncClient() as client:
        result = await get_current_air_quality(client, 1.35, 103.82, test_settings)

    assert result.error is not None
    assert result.us_aqi is None


async def test_get_current_air_quality_timeout_degrades_gracefully(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(AIR_QUALITY_URL).mock(side_effect=httpx.TimeoutException("timed out"))
    async with httpx.AsyncClient() as client:
        result = await get_current_air_quality(client, 1.35, 103.82, test_settings)

    assert result.error is not None


async def test_get_current_air_quality_malformed_json_degrades_gracefully(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(AIR_QUALITY_URL).mock(return_value=httpx.Response(200, json={"unexpected": "shape"}))
    async with httpx.AsyncClient() as client:
        result = await get_current_air_quality(client, 1.35, 103.82, test_settings)

    assert result.error is not None


@pytest.mark.parametrize(
    "us_aqi,expected_category,expected_color",
    [
        (0, "Good", "green"),
        (50, "Good", "green"),
        (51, "Moderate", "yellow"),
        (100, "Moderate", "yellow"),
        (101, "Unhealthy for Sensitive Groups", "orange"),
        (150, "Unhealthy for Sensitive Groups", "orange"),
        (151, "Unhealthy", "red"),
        (200, "Unhealthy", "red"),
        (201, "Very Unhealthy", "purple"),
        (300, "Very Unhealthy", "purple"),
        (301, "Hazardous", "maroon"),
        (500, "Hazardous", "maroon"),
    ],
)
def test_classify_us_aqi_boundaries(us_aqi: int, expected_category: str, expected_color: str) -> None:
    category, color = classify_us_aqi(us_aqi)
    assert category == expected_category
    assert color == expected_color
