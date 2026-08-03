from __future__ import annotations

from app.cache import TTLCache, cache_key


def test_cache_key_rounds_coordinates() -> None:
    assert cache_key(1.35211234, 103.81989999) == (1.35, 103.82)


def test_get_returns_none_for_missing_key() -> None:
    cache = TTLCache(ttl_seconds=60)
    assert cache.get((1.0, 2.0)) is None


def test_get_returns_value_before_expiry() -> None:
    cache: TTLCache = TTLCache(ttl_seconds=60)
    cache.set((1.0, 2.0), "value", now=1000.0)  # type: ignore[arg-type]
    assert cache.get((1.0, 2.0), now=1030.0) == "value"


def test_get_returns_value_exactly_at_ttl_boundary() -> None:
    cache: TTLCache = TTLCache(ttl_seconds=60)
    cache.set((1.0, 2.0), "value", now=1000.0)  # type: ignore[arg-type]
    assert cache.get((1.0, 2.0), now=1060.0) == "value"


def test_get_returns_none_after_expiry() -> None:
    cache: TTLCache = TTLCache(ttl_seconds=60)
    cache.set((1.0, 2.0), "value", now=1000.0)  # type: ignore[arg-type]
    assert cache.get((1.0, 2.0), now=1060.1) is None


def test_clear_removes_all_entries() -> None:
    cache: TTLCache = TTLCache(ttl_seconds=60)
    cache.set((1.0, 2.0), "value")  # type: ignore[arg-type]
    cache.clear()
    assert cache.get((1.0, 2.0)) is None


def test_set_evicts_oldest_entry_once_max_entries_is_reached() -> None:
    cache: TTLCache = TTLCache(ttl_seconds=60, max_entries=2)
    cache.set((1.0, 1.0), "first")  # type: ignore[arg-type]
    cache.set((2.0, 2.0), "second")  # type: ignore[arg-type]
    cache.set((3.0, 3.0), "third")  # type: ignore[arg-type]

    assert cache.get((1.0, 1.0)) is None  # evicted -- was oldest
    assert cache.get((2.0, 2.0)) == "second"
    assert cache.get((3.0, 3.0)) == "third"


def test_set_does_not_evict_when_updating_an_existing_key() -> None:
    cache: TTLCache = TTLCache(ttl_seconds=60, max_entries=2)
    cache.set((1.0, 1.0), "first")  # type: ignore[arg-type]
    cache.set((2.0, 2.0), "second")  # type: ignore[arg-type]
    cache.set((1.0, 1.0), "first-updated")  # type: ignore[arg-type]

    assert cache.get((1.0, 1.0)) == "first-updated"
    assert cache.get((2.0, 2.0)) == "second"
