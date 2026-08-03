from __future__ import annotations

import time

from app.models import ConditionsResponse

# Rounding precision for cache keys. round(lat, 2) is ~1.1km of latitude
# precision -- coarse enough that GPS jitter between refreshes still hits the
# same cache entry (protects the free upstream APIs from being hammered by
# rapid repeated refresh clicks), fine enough to still be a distinct location.
CACHE_KEY_PRECISION = 2


def cache_key(latitude: float, longitude: float) -> tuple[float, float]:
    return (round(latitude, CACHE_KEY_PRECISION), round(longitude, CACHE_KEY_PRECISION))


class TTLCache:
    """In-memory, process-lifetime-only cache. Never persisted to disk, so no
    location history survives a restart -- this is intentional (see the
    "no data leaked" / stateless requirement).
    """

    def __init__(self, ttl_seconds: int) -> None:
        self._ttl_seconds = ttl_seconds
        self._store: dict[tuple[float, float], tuple[float, ConditionsResponse]] = {}

    def get(self, key: tuple[float, float], *, now: float | None = None) -> ConditionsResponse | None:
        entry = self._store.get(key)
        if entry is None:
            return None
        stored_at, value = entry
        current = now if now is not None else time.monotonic()
        if current - stored_at > self._ttl_seconds:
            return None
        return value

    def set(self, key: tuple[float, float], value: ConditionsResponse, *, now: float | None = None) -> None:
        self._store[key] = (now if now is not None else time.monotonic(), value)

    def clear(self) -> None:
        self._store.clear()
