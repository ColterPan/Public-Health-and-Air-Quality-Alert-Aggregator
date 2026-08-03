from __future__ import annotations

import httpx
import respx

from app.config import Settings
from app.models import LocationSource
from app.services.geolocation import resolve_location

IP_URL = "https://ipapi.co/json/"


async def test_resolve_location_with_browser_coords_skips_ip_call(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    route = respx_mock.get(IP_URL).mock(return_value=httpx.Response(200, json={}))

    async with httpx.AsyncClient() as client:
        result = await resolve_location(client, 1.3, 103.8, test_settings)

    assert result.source == LocationSource.BROWSER
    assert result.latitude == 1.3
    assert result.longitude == 103.8
    assert route.call_count == 0


async def test_resolve_location_ip_geolocation_success(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(IP_URL).mock(
        return_value=httpx.Response(200, json={"latitude": 51.5, "longitude": -0.12, "city": "London"})
    )

    async with httpx.AsyncClient() as client:
        result = await resolve_location(client, None, None, test_settings)

    assert result.source == LocationSource.IP
    assert result.city == "London"
    assert result.latitude == 51.5
    assert result.is_fallback is False


async def test_resolve_location_ip_rate_limited_falls_back_to_default(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(IP_URL).mock(return_value=httpx.Response(429))

    async with httpx.AsyncClient() as client:
        result = await resolve_location(client, None, None, test_settings)

    assert result.source == LocationSource.FALLBACK
    assert result.is_fallback is True
    assert result.latitude == test_settings.fallback_latitude
    assert result.longitude == test_settings.fallback_longitude


async def test_resolve_location_ip_timeout_falls_back_to_default(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(IP_URL).mock(side_effect=httpx.TimeoutException("timed out"))

    async with httpx.AsyncClient() as client:
        result = await resolve_location(client, None, None, test_settings)

    assert result.source == LocationSource.FALLBACK


async def test_resolve_location_ip_malformed_json_falls_back_to_default(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(IP_URL).mock(return_value=httpx.Response(200, json={"unexpected": "shape"}))

    async with httpx.AsyncClient() as client:
        result = await resolve_location(client, None, None, test_settings)

    assert result.source == LocationSource.FALLBACK


async def test_resolve_location_asymmetric_coords_uses_ip_path(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    # Only latitude provided (no longitude) -- insufficient for the browser
    # path, must fall through to IP geolocation rather than half-using it.
    respx_mock.get(IP_URL).mock(
        return_value=httpx.Response(200, json={"latitude": 51.5, "longitude": -0.12, "city": "London"})
    )

    async with httpx.AsyncClient() as client:
        result = await resolve_location(client, 1.3, None, test_settings)

    assert result.source == LocationSource.IP
