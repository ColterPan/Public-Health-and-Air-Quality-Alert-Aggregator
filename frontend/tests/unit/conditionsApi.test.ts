import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, getConditions } from "../../src/api/conditionsApi";

const GOOD_RESPONSE_BODY = {
  location: { latitude: 1.35, longitude: 103.82, source: "browser", city: null, is_fallback: false },
  weather: {
    temperature_c: 28,
    wind_speed_kmh: 10,
    weather_code: 0,
    description: "Clear sky",
    error: null,
  },
  air_quality: {
    us_aqi: 42,
    european_aqi: 20,
    pm2_5: 8,
    pm10: 12,
    ozone: 30,
    category: "Good",
    category_color: "green",
    error: null,
  },
  alert: { level: "ok", reasons: [] },
  partial: false,
  fetched_at: "2026-08-03T00:00:00Z",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("conditionsApi.getConditions", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds the request URL with lat/lon when coordinates are given", async () => {
    const fetchMock = vi.fn(async (_url: string) => jsonResponse(GOOD_RESPONSE_BODY));
    vi.stubGlobal("fetch", fetchMock);

    await getConditions({ latitude: 1.35, longitude: 103.82 });

    const calledUrl = new URL(fetchMock.mock.calls[0][0]);
    expect(calledUrl.pathname).toBe("/api/conditions");
    expect(calledUrl.searchParams.get("lat")).toBe("1.35");
    expect(calledUrl.searchParams.get("lon")).toBe("103.82");
  });

  it("omits lat/lon from the request URL when coordinates are null", async () => {
    const fetchMock = vi.fn(async (_url: string) => jsonResponse(GOOD_RESPONSE_BODY));
    vi.stubGlobal("fetch", fetchMock);

    await getConditions(null);

    const calledUrl = new URL(fetchMock.mock.calls[0][0]);
    expect(calledUrl.searchParams.has("lat")).toBe(false);
    expect(calledUrl.searchParams.has("lon")).toBe(false);
  });

  it("returns the parsed response body on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(GOOD_RESPONSE_BODY)),
    );

    const result = await getConditions(null);

    expect(result.alert.level).toBe("ok");
    expect(result.air_quality.us_aqi).toBe(42);
  });

  it("throws an ApiError with a friendly message when the network request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("network down");
      }),
    );

    await expect(getConditions(null)).rejects.toThrow(ApiError);
    await expect(getConditions(null)).rejects.toThrow(/could not reach the backend/i);
  });

  it("throws an ApiError when the response is not ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 500 })),
    );

    await expect(getConditions(null)).rejects.toThrow(ApiError);
    await expect(getConditions(null)).rejects.toThrow(/status 500/);
  });

  it("throws an ApiError when the response body doesn't match the expected shape", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ unexpected: "shape" })),
    );

    await expect(getConditions(null)).rejects.toThrow(ApiError);
    await expect(getConditions(null)).rejects.toThrow(/unexpected shape/i);
  });
});
