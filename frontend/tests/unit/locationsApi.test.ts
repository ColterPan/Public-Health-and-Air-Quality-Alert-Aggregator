import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../src/api/apiError";
import { searchLocations } from "../../src/api/locationsApi";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe("locationsApi.searchLocations", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds the request URL with the query string", async () => {
    const fetchMock = vi.fn(async (_url: string) => jsonResponse({ results: [], error: null }));
    vi.stubGlobal("fetch", fetchMock);

    await searchLocations("Tokyo");

    const calledUrl = new URL(fetchMock.mock.calls[0][0]);
    expect(calledUrl.pathname).toBe("/api/locations/search");
    expect(calledUrl.searchParams.get("query")).toBe("Tokyo");
  });

  it("returns the results array on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          results: [
            { name: "Tokyo", country: "Japan", admin1: "Tokyo", latitude: 35.6895, longitude: 139.69171 },
          ],
          error: null,
        }),
      ),
    );

    const results = await searchLocations("Tokyo");

    expect(results).toHaveLength(1);
    expect(results[0].name).toBe("Tokyo");
  });

  it("throws an ApiError when the network request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("network down");
      }),
    );

    await expect(searchLocations("Tokyo")).rejects.toThrow(ApiError);
    await expect(searchLocations("Tokyo")).rejects.toThrow(/could not reach the backend/i);
  });

  it("throws an ApiError when the response is not ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 500 })),
    );

    await expect(searchLocations("Tokyo")).rejects.toThrow(ApiError);
    await expect(searchLocations("Tokyo")).rejects.toThrow(/status 500/);
  });

  it("throws an ApiError when the response body doesn't match the expected shape", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ unexpected: "shape" })),
    );

    await expect(searchLocations("Tokyo")).rejects.toThrow(ApiError);
    await expect(searchLocations("Tokyo")).rejects.toThrow(/unexpected shape/i);
  });

  it("throws an ApiError carrying the backend's error message when the search itself degraded", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ results: [], error: "Location search unavailable: timed out" })),
    );

    await expect(searchLocations("Tokyo")).rejects.toThrow("Location search unavailable: timed out");
  });
});
