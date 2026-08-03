from __future__ import annotations

import httpx
from fastapi import APIRouter, Depends, Query

from app.config import Settings, get_settings
from app.deps import get_http_client
from app.models import LocationSearchResponse
from app.services.geocoding import search_locations

router = APIRouter()


@router.get("/api/locations/search", response_model=LocationSearchResponse)
async def search_locations_route(
    query: str = Query(min_length=1, max_length=100),
    settings: Settings = Depends(get_settings),
    client: httpx.AsyncClient = Depends(get_http_client),
) -> LocationSearchResponse:
    """Look up place names for the location-search feature. Always returns
    200 -- an upstream failure degrades to an empty result list plus an
    ``error`` message rather than failing the request.
    """
    return await search_locations(client, query, settings)
