from __future__ import annotations

from collections.abc import Iterator

import pytest
import respx
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app


@pytest.fixture
def test_settings() -> Settings:
    """Deterministic settings for tests -- explicit values rather than
    relying on a real .env file, so test behavior never depends on the
    developer's local environment.
    """
    return Settings(
        frontend_origin="http://localhost:5173",
        cache_ttl_seconds=300,
        http_timeout_seconds=5.0,
        fallback_latitude=1.3521,
        fallback_longitude=103.8198,
        fallback_location_name="Singapore",
        aqi_caution_threshold=101,
        aqi_warning_threshold=151,
        wind_caution_kmh=40.0,
        wind_warning_kmh=70.0,
    )


@pytest.fixture
def client(test_settings: Settings) -> Iterator[TestClient]:
    # FastAPI's synchronous TestClient is used deliberately here rather than
    # an async httpx client: it is what actually triggers the app's lifespan
    # (startup/shutdown), which is what constructs app.state.http_client and
    # app.state.cache. The route handlers underneath are still fully async
    # and run through the real ASGI/anyio path -- only the test client's
    # calling convention is synchronous.
    app.dependency_overrides[get_settings] = lambda: test_settings
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def respx_mock() -> Iterator[respx.MockRouter]:
    """Intercepts every outbound httpx call made during the test. Any request
    that isn't explicitly mocked raises (respx's default
    ``assert_all_mocked=True``) instead of silently hitting the real network
    -- this is what makes the suite hermetic and deterministic.
    """
    with respx.mock(assert_all_called=False) as mock_router:
        yield mock_router
