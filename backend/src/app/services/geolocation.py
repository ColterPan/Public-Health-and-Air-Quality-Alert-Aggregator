from __future__ import annotations

import httpx

from app.config import Settings
from app.models import LocationInfo, LocationSource


async def resolve_location(
    client: httpx.AsyncClient,
    latitude: float | None,
    longitude: float | None,
    settings: Settings,
) -> LocationInfo:
    """Resolve the location to use for this request.

    Precedence:
    1. Browser-supplied coordinates, if both latitude and longitude are given.
    2. IP-based geolocation (ipapi.co), best-effort.
    3. Hardcoded fallback location from settings (defaults to Singapore).

    Never raises -- any failure at step 2 silently falls through to step 3, so
    the endpoint always has a usable location.
    """
    if latitude is not None and longitude is not None:
        return LocationInfo(latitude=latitude, longitude=longitude, source=LocationSource.BROWSER)

    try:
        response = await client.get(settings.ip_geolocation_url, timeout=settings.http_timeout_seconds)
        response.raise_for_status()
        data = response.json()
        return LocationInfo(
            latitude=float(data["latitude"]),
            longitude=float(data["longitude"]),
            source=LocationSource.IP,
            city=data.get("city"),
        )
    except httpx.HTTPError:
        pass
    except (KeyError, TypeError, ValueError):
        pass

    return LocationInfo(
        latitude=settings.fallback_latitude,
        longitude=settings.fallback_longitude,
        source=LocationSource.FALLBACK,
        city=settings.fallback_location_name,
        is_fallback=True,
    )
