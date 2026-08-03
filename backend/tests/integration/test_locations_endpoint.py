from __future__ import annotations

import httpx
import respx
from fastapi.testclient import TestClient

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"


def test_search_returns_results(client: TestClient, respx_mock: respx.MockRouter) -> None:
    respx_mock.get(GEOCODING_URL).mock(
        return_value=httpx.Response(
            200,
            json={
                "results": [
                    {
                        "name": "Tokyo",
                        "latitude": 35.6895,
                        "longitude": 139.69171,
                        "country": "Japan",
                        "admin1": "Tokyo",
                    }
                ]
            },
        )
    )

    response = client.get("/api/locations/search", params={"query": "Tokyo"})

    assert response.status_code == 200
    body = response.json()
    assert body["error"] is None
    assert len(body["results"]) == 1
    assert body["results"][0]["name"] == "Tokyo"


def test_search_upstream_failure_returns_200_with_empty_results(
    client: TestClient, respx_mock: respx.MockRouter
) -> None:
    respx_mock.get(GEOCODING_URL).mock(return_value=httpx.Response(500))

    response = client.get("/api/locations/search", params={"query": "Tokyo"})

    assert response.status_code == 200
    body = response.json()
    assert body["results"] == []
    assert body["error"] is not None


def test_search_rejects_empty_query(client: TestClient) -> None:
    response = client.get("/api/locations/search", params={"query": ""})
    assert response.status_code == 422


def test_search_rejects_missing_query(client: TestClient) -> None:
    response = client.get("/api/locations/search")
    assert response.status_code == 422


def test_search_rejects_overly_long_query(client: TestClient) -> None:
    response = client.get("/api/locations/search", params={"query": "a" * 101})
    assert response.status_code == 422
