from __future__ import annotations

import httpx
from fastapi import Request

from app.cache import TTLCache


def get_http_client(request: Request) -> httpx.AsyncClient:
    client: httpx.AsyncClient = request.app.state.http_client
    return client


def get_cache(request: Request) -> TTLCache:
    cache: TTLCache = request.app.state.cache
    return cache
