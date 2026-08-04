import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useConditions } from "../../src/hooks/useConditions";
import type { GeolocationState } from "../../src/hooks/useGeolocation";
import type { ConditionsResponse } from "../../src/types/conditions";

vi.mock("../../src/api/conditionsApi", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../src/api/conditionsApi")>();
  return { ...actual, getConditions: vi.fn() };
});
vi.mock("../../src/lib/notifications", () => ({
  showConditionsNotification: vi.fn(),
}));

import { ApiError, getConditions } from "../../src/api/conditionsApi";
import { showConditionsNotification } from "../../src/lib/notifications";

const BASE: ConditionsResponse = {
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

const SUCCESS_OK: ConditionsResponse = BASE;
const SUCCESS_WARNING: ConditionsResponse = {
  ...BASE,
  alert: { level: "warning", reasons: ["Air quality is Unhealthy (AQI 165)"] },
};

describe("useConditions", () => {
  beforeEach(() => {
    vi.mocked(getConditions).mockReset();
    vi.mocked(showConditionsNotification).mockReset();
  });

  it("does not fetch while geolocation is idle or loading", () => {
    const { rerender } = renderHook(
      ({ geo }: { geo: GeolocationState }) => useConditions(geo, null),
      { initialProps: { geo: { status: "idle" } as GeolocationState } },
    );
    expect(getConditions).not.toHaveBeenCalled();

    rerender({ geo: { status: "loading" } as GeolocationState });
    expect(getConditions).not.toHaveBeenCalled();
  });

  it("fetches with coordinates once geolocation succeeds", async () => {
    vi.mocked(getConditions).mockResolvedValue(SUCCESS_OK);
    const geo: GeolocationState = { status: "success", coords: { latitude: 1.35, longitude: 103.82 } };

    const { result } = renderHook(() => useConditions(geo, null));

    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(getConditions).toHaveBeenCalledWith({ latitude: 1.35, longitude: 103.82 });
    expect(result.current.data).toEqual(SUCCESS_OK);
  });

  it("fetches with null coordinates when geolocation was denied", async () => {
    vi.mocked(getConditions).mockResolvedValue(SUCCESS_OK);
    const geo: GeolocationState = { status: "denied" };

    renderHook(() => useConditions(geo, null));

    await waitFor(() => expect(getConditions).toHaveBeenCalledWith(null));
  });

  it("surfaces the ApiError message on failure", async () => {
    vi.mocked(getConditions).mockRejectedValue(new ApiError("boom"));
    const geo: GeolocationState = { status: "denied" };

    const { result } = renderHook(() => useConditions(geo, null));

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.errorMessage).toBe("boom");
  });

  it("falls back to a generic message for non-ApiError failures", async () => {
    vi.mocked(getConditions).mockRejectedValue(new Error("weird"));
    const geo: GeolocationState = { status: "denied" };

    const { result } = renderHook(() => useConditions(geo, null));

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.errorMessage).toMatch(/something went wrong/i);
  });

  it("notifies once on a fresh warning and does not repeat on an identical refetch", async () => {
    vi.mocked(getConditions)
      .mockResolvedValueOnce(SUCCESS_OK)
      .mockResolvedValueOnce(SUCCESS_WARNING)
      .mockResolvedValueOnce(SUCCESS_WARNING);
    const geo: GeolocationState = { status: "denied" };

    const { result } = renderHook(() => useConditions(geo, null));

    await waitFor(() => expect(result.current.data).toEqual(SUCCESS_OK));
    expect(showConditionsNotification).not.toHaveBeenCalled();

    act(() => {
      result.current.refetch();
    });
    await waitFor(() => expect(result.current.data).toEqual(SUCCESS_WARNING));
    expect(showConditionsNotification).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.refetch();
    });
    await waitFor(() => expect(getConditions).toHaveBeenCalledTimes(3));
    expect(showConditionsNotification).toHaveBeenCalledTimes(1);
  });

  it("notifies again for a recurring alert once it has cleared back to ok in between", async () => {
    vi.mocked(getConditions)
      .mockResolvedValueOnce(SUCCESS_WARNING)
      .mockResolvedValueOnce(SUCCESS_OK)
      .mockResolvedValueOnce(SUCCESS_WARNING);
    const geo: GeolocationState = { status: "denied" };

    const { result } = renderHook(() => useConditions(geo, null));

    await waitFor(() => expect(result.current.data).toEqual(SUCCESS_WARNING));
    expect(showConditionsNotification).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.refetch();
    });
    await waitFor(() => expect(result.current.data).toEqual(SUCCESS_OK));
    expect(showConditionsNotification).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.refetch();
    });
    await waitFor(() => expect(getConditions).toHaveBeenCalledTimes(3));
    expect(showConditionsNotification).toHaveBeenCalledTimes(2);
  });

  describe("manual location override", () => {
    it("fetches with the override coordinates instead of geolocation when both are present", async () => {
      vi.mocked(getConditions).mockResolvedValue(SUCCESS_OK);
      const geo: GeolocationState = { status: "success", coords: { latitude: 1.35, longitude: 103.82 } };
      const override = { latitude: 35.6895, longitude: 139.69171 };

      renderHook(() => useConditions(geo, override));

      await waitFor(() => expect(getConditions).toHaveBeenCalledWith(override));
    });

    it("ignores idle/loading geolocation and fetches immediately when an override is set", async () => {
      vi.mocked(getConditions).mockResolvedValue(SUCCESS_OK);
      const geo: GeolocationState = { status: "loading" };
      const override = { latitude: 35.6895, longitude: 139.69171 };

      renderHook(() => useConditions(geo, override));

      await waitFor(() => expect(getConditions).toHaveBeenCalledWith(override));
    });

    it("reverts to geolocation-derived coordinates once the override is cleared", async () => {
      vi.mocked(getConditions).mockResolvedValue(SUCCESS_OK);
      const geo: GeolocationState = { status: "success", coords: { latitude: 1.35, longitude: 103.82 } };
      const override = { latitude: 35.6895, longitude: 139.69171 };

      const { rerender } = renderHook(
        ({ o }: { o: { latitude: number; longitude: number } | null }) => useConditions(geo, o),
        { initialProps: { o: override as { latitude: number; longitude: number } | null } },
      );
      await waitFor(() => expect(getConditions).toHaveBeenLastCalledWith(override));

      rerender({ o: null });
      await waitFor(() => expect(getConditions).toHaveBeenLastCalledWith({ latitude: 1.35, longitude: 103.82 }));
    });

    it("refetch respects the currently active override", async () => {
      vi.mocked(getConditions).mockResolvedValue(SUCCESS_OK);
      const geo: GeolocationState = { status: "denied" };
      const override = { latitude: 35.6895, longitude: 139.69171 };

      const { result } = renderHook(() => useConditions(geo, override));
      await waitFor(() => expect(getConditions).toHaveBeenCalledTimes(1));

      act(() => {
        result.current.refetch();
      });
      await waitFor(() => expect(getConditions).toHaveBeenCalledTimes(2));
      expect(getConditions).toHaveBeenLastCalledWith(override);
    });

    it("does not refetch in a loop when the caller passes a new override object each render", async () => {
      // Regression: App.tsx builds `override` as a fresh object literal on
      // every render. If the effect keys on object identity rather than the
      // lat/lon values, every fetch's setState re-renders, produces a new
      // object, and re-triggers the effect -- an infinite fetch loop that
      // pins the UI on "Checking conditions..." and visibly flickers.
      vi.mocked(getConditions).mockResolvedValue(SUCCESS_OK);
      const geo: GeolocationState = { status: "denied" };

      const { result, rerender } = renderHook(() =>
        // New object identity, identical values -- exactly what App.tsx does.
        useConditions(geo, { latitude: 35.6895, longitude: 139.69171 }),
      );

      await waitFor(() => expect(result.current.status).toBe("success"));

      // Force extra renders the way real state updates would.
      rerender();
      rerender();
      await waitFor(() => expect(result.current.status).toBe("success"));

      expect(getConditions).toHaveBeenCalledTimes(1);
    });

    it("refetches exactly once when the override changes to a different place", async () => {
      vi.mocked(getConditions).mockResolvedValue(SUCCESS_OK);
      const geo: GeolocationState = { status: "denied" };

      const { rerender } = renderHook(
        ({ lat, lon }: { lat: number; lon: number }) =>
          useConditions(geo, { latitude: lat, longitude: lon }),
        { initialProps: { lat: 35.6895, lon: 139.69171 } },
      );
      await waitFor(() => expect(getConditions).toHaveBeenCalledTimes(1));

      rerender({ lat: 1.4927, lon: 103.7414 });
      await waitFor(() => expect(getConditions).toHaveBeenCalledTimes(2));
      expect(getConditions).toHaveBeenLastCalledWith({ latitude: 1.4927, longitude: 103.7414 });

      // Re-rendering with the same values must not trigger a third fetch.
      rerender({ lat: 1.4927, lon: 103.7414 });
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(getConditions).toHaveBeenCalledTimes(2);
    });
  });
});
