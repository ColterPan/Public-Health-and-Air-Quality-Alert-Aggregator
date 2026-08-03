from __future__ import annotations

import httpx

from app.config import Settings
from app.models import LocationSearchResponse, LocationSearchResult


async def search_locations(
    client: httpx.AsyncClient, query: str, settings: Settings
) -> LocationSearchResponse:
    """Look up place names via Open-Meteo's geocoding API. Never raises --
    any network, HTTP, or parsing failure is captured into
    ``LocationSearchResponse.error`` with an empty result list, so the
    frontend can show a friendly "search unavailable" message instead of
    crashing.
    """
    params: dict[str, str | int] = {
        "name": query,
        "count": settings.location_search_result_count,
        "language": "en",
    }
    try:
        response = await client.get(
            settings.open_meteo_geocoding_url,
            params=params,
            timeout=settings.http_timeout_seconds,
        )
        response.raise_for_status()
        raw_results = response.json().get("results", [])
        results = [
            LocationSearchResult(
                name=item["name"],
                country=item.get("country"),
                admin1=item.get("admin1"),
                latitude=item["latitude"],
                longitude=item["longitude"],
            )
            for item in raw_results
        ]
        return LocationSearchResponse(results=results)
    except httpx.HTTPError as exc:
        return LocationSearchResponse(error=f"Location search unavailable: {exc}")
    except (KeyError, TypeError, ValueError) as exc:
        return LocationSearchResponse(error=f"Location search returned unexpected data: {exc}")
