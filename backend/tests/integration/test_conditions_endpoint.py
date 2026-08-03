from __future__ import annotations

import time

import httpx
import respx
from fastapi.testclient import TestClient

from app.api.conditions import get_cache
from app.cache import TTLCache
from app.config import Settings
from app.main import app

WEATHER_URL = "https://api.open-meteo.com/v1/forecast"
AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
IP_URL = "https://ipapi.co/json/"

GOOD_WEATHER_JSON = {"current": {"temperature_2m": 28.0, "wind_speed_10m": 10.0, "weather_code": 0}}
GOOD_AIR_QUALITY_JSON = {
    "current": {"us_aqi": 42, "european_aqi": 20, "pm2_5": 8.0, "pm10": 12.0, "ozone": 30.0}
}
BAD_AIR_QUALITY_JSON = {
    "current": {"us_aqi": 165, "european_aqi": 90, "pm2_5": 60.0, "pm10": 80.0, "ozone": 40.0}
}


def test_happy_path_with_browser_coords(client: TestClient, respx_mock: respx.MockRouter) -> None:
    respx_mock.get(WEATHER_URL).mock(return_value=httpx.Response(200, json=GOOD_WEATHER_JSON))
    respx_mock.get(AIR_QUALITY_URL).mock(return_value=httpx.Response(200, json=GOOD_AIR_QUALITY_JSON))

    response = client.get("/api/conditions", params={"lat": 1.35, "lon": 103.82})

    assert response.status_code == 200
    body = response.json()
    assert body["partial"] is False
    assert body["location"]["source"] == "browser"
    assert body["alert"]["level"] == "ok"


def test_no_params_ip_geolocation_success(client: TestClient, respx_mock: respx.MockRouter) -> None:
    respx_mock.get(IP_URL).mock(
        return_value=httpx.Response(200, json={"latitude": 51.5, "longitude": -0.12, "city": "London"})
    )
    respx_mock.get(WEATHER_URL).mock(return_value=httpx.Response(200, json=GOOD_WEATHER_JSON))
    respx_mock.get(AIR_QUALITY_URL).mock(return_value=httpx.Response(200, json=GOOD_AIR_QUALITY_JSON))

    response = client.get("/api/conditions")

    assert response.status_code == 200
    assert response.json()["location"]["source"] == "ip"


def test_no_params_ip_geolocation_fails_falls_back(client: TestClient, respx_mock: respx.MockRouter) -> None:
    respx_mock.get(IP_URL).mock(return_value=httpx.Response(500))
    respx_mock.get(WEATHER_URL).mock(return_value=httpx.Response(200, json=GOOD_WEATHER_JSON))
    respx_mock.get(AIR_QUALITY_URL).mock(return_value=httpx.Response(200, json=GOOD_AIR_QUALITY_JSON))

    response = client.get("/api/conditions")

    assert response.status_code == 200
    body = response.json()
    assert body["location"]["source"] == "fallback"
    assert body["location"]["is_fallback"] is True


def test_weather_fails_air_quality_succeeds_gives_partial_response(
    client: TestClient, respx_mock: respx.MockRouter
) -> None:
    respx_mock.get(WEATHER_URL).mock(return_value=httpx.Response(500))
    respx_mock.get(AIR_QUALITY_URL).mock(return_value=httpx.Response(200, json=GOOD_AIR_QUALITY_JSON))

    response = client.get("/api/conditions", params={"lat": 1.35, "lon": 103.82})

    assert response.status_code == 200
    body = response.json()
    assert body["partial"] is True
    assert body["weather"]["error"] is not None
    assert body["air_quality"]["error"] is None


def test_both_upstreams_fail_never_fabricates_a_warning(
    client: TestClient, respx_mock: respx.MockRouter
) -> None:
    respx_mock.get(WEATHER_URL).mock(return_value=httpx.Response(500))
    respx_mock.get(AIR_QUALITY_URL).mock(return_value=httpx.Response(500))

    response = client.get("/api/conditions", params={"lat": 1.35, "lon": 103.82})

    assert response.status_code == 200
    body = response.json()
    assert body["partial"] is True
    assert body["alert"]["level"] == "ok"


def test_bad_aqi_fixture_produces_warning_alert(client: TestClient, respx_mock: respx.MockRouter) -> None:
    respx_mock.get(WEATHER_URL).mock(return_value=httpx.Response(200, json=GOOD_WEATHER_JSON))
    respx_mock.get(AIR_QUALITY_URL).mock(return_value=httpx.Response(200, json=BAD_AIR_QUALITY_JSON))

    response = client.get("/api/conditions", params={"lat": 1.35, "lon": 103.82})

    assert response.status_code == 200
    assert response.json()["alert"]["level"] == "warning"


def test_cache_hit_avoids_second_upstream_call(client: TestClient, respx_mock: respx.MockRouter) -> None:
    weather_route = respx_mock.get(WEATHER_URL).mock(return_value=httpx.Response(200, json=GOOD_WEATHER_JSON))
    aq_route = respx_mock.get(AIR_QUALITY_URL).mock(
        return_value=httpx.Response(200, json=GOOD_AIR_QUALITY_JSON)
    )

    client.get("/api/conditions", params={"lat": 1.35, "lon": 103.82})
    client.get("/api/conditions", params={"lat": 1.35, "lon": 103.82})

    assert weather_route.call_count == 1
    assert aq_route.call_count == 1


def test_cache_expiry_triggers_a_fresh_upstream_call(
    client: TestClient, respx_mock: respx.MockRouter
) -> None:
    weather_route = respx_mock.get(WEATHER_URL).mock(return_value=httpx.Response(200, json=GOOD_WEATHER_JSON))
    aq_route = respx_mock.get(AIR_QUALITY_URL).mock(
        return_value=httpx.Response(200, json=GOOD_AIR_QUALITY_JSON)
    )

    # A single shared, immediately-expiring cache: this exercises the real
    # TTL-expiry branch in TTLCache.get(), not just "no cache configured".
    shared_cache = TTLCache(ttl_seconds=0)
    app.dependency_overrides[get_cache] = lambda: shared_cache
    try:
        client.get("/api/conditions", params={"lat": 1.35, "lon": 103.82})
        # Guarantee the monotonic clock has measurably advanced past the
        # zero-second TTL before the second call -- avoids flakiness from
        # sub-millisecond clock resolution on some platforms.
        time.sleep(0.01)
        client.get("/api/conditions", params={"lat": 1.35, "lon": 103.82})
    finally:
        del app.dependency_overrides[get_cache]

    assert weather_route.call_count == 2
    assert aq_route.call_count == 2


def test_invalid_latitude_returns_422(client: TestClient) -> None:
    response = client.get("/api/conditions", params={"lat": 999, "lon": 103.82})
    assert response.status_code == 422


def test_cors_header_matches_configured_origin_never_wildcard(
    client: TestClient, respx_mock: respx.MockRouter, test_settings: Settings
) -> None:
    respx_mock.get(WEATHER_URL).mock(return_value=httpx.Response(200, json=GOOD_WEATHER_JSON))
    respx_mock.get(AIR_QUALITY_URL).mock(return_value=httpx.Response(200, json=GOOD_AIR_QUALITY_JSON))

    response = client.get(
        "/api/conditions",
        params={"lat": 1.35, "lon": 103.82},
        headers={"Origin": test_settings.frontend_origin},
    )

    assert response.headers["access-control-allow-origin"] == test_settings.frontend_origin
    assert response.headers["access-control-allow-origin"] != "*"


def test_health_endpoint(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
