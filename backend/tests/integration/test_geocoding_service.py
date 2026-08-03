from __future__ import annotations

import httpx
import respx

from app.config import Settings
from app.services.geocoding import search_locations

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"


async def test_search_locations_success(respx_mock: respx.MockRouter, test_settings: Settings) -> None:
    respx_mock.get(GEOCODING_URL).mock(
        return_value=httpx.Response(
            200,
            json={
                "results": [
                    {
                        "id": 1850147,
                        "name": "Tokyo",
                        "latitude": 35.6895,
                        "longitude": 139.69171,
                        "country": "Japan",
                        "admin1": "Tokyo",
                    },
                    {
                        "id": 5850,
                        "name": "Tokyo",
                        "latitude": 36.0,
                        "longitude": -95.0,
                        "country": "United States",
                        "admin1": "Oklahoma",
                    },
                ]
            },
        )
    )

    async with httpx.AsyncClient() as client:
        result = await search_locations(client, "Tokyo", test_settings)

    assert result.error is None
    assert len(result.results) == 2
    assert result.results[0].name == "Tokyo"
    assert result.results[0].country == "Japan"
    assert result.results[0].admin1 == "Tokyo"
    assert result.results[0].latitude == 35.6895


async def test_search_locations_no_matches_missing_results_key(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    # Open-Meteo omits the "results" key entirely (rather than returning an
    # empty array) when nothing matches -- must not KeyError.
    respx_mock.get(GEOCODING_URL).mock(return_value=httpx.Response(200, json={"generationtime_ms": 0.5}))

    async with httpx.AsyncClient() as client:
        result = await search_locations(client, "zzzznotarealplace", test_settings)

    assert result.error is None
    assert result.results == []


async def test_search_locations_missing_optional_fields(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(GEOCODING_URL).mock(
        return_value=httpx.Response(
            200,
            json={"results": [{"name": "Atlantis", "latitude": 0.0, "longitude": 0.0}]},
        )
    )

    async with httpx.AsyncClient() as client:
        result = await search_locations(client, "Atlantis", test_settings)

    assert result.error is None
    assert result.results[0].country is None
    assert result.results[0].admin1 is None


async def test_search_locations_http_error_degrades_gracefully(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(GEOCODING_URL).mock(return_value=httpx.Response(500))

    async with httpx.AsyncClient() as client:
        result = await search_locations(client, "Tokyo", test_settings)

    assert result.error is not None
    assert result.results == []


async def test_search_locations_timeout_degrades_gracefully(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(GEOCODING_URL).mock(side_effect=httpx.TimeoutException("timed out"))

    async with httpx.AsyncClient() as client:
        result = await search_locations(client, "Tokyo", test_settings)

    assert result.error is not None


async def test_search_locations_malformed_result_degrades_gracefully(
    respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(GEOCODING_URL).mock(
        return_value=httpx.Response(200, json={"results": [{"unexpected": "shape"}]})
    )

    async with httpx.AsyncClient() as client:
        result = await search_locations(client, "Tokyo", test_settings)

    assert result.error is not None
    assert result.results == []
