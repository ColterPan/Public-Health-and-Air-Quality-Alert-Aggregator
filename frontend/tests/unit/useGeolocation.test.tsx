import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useGeolocation } from "../../src/hooks/useGeolocation";

describe("useGeolocation", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("resolves to success with coordinates", async () => {
    const getCurrentPosition = vi.fn((success: PositionCallback) => {
      success({
        coords: { latitude: 1.35, longitude: 103.82 },
        timestamp: Date.now(),
      } as GeolocationPosition);
    });
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });

    const { result } = renderHook(() => useGeolocation());

    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current).toMatchObject({
      status: "success",
      coords: { latitude: 1.35, longitude: 103.82 },
    });
  });

  it("resolves to denied when permission is refused", async () => {
    const getCurrentPosition = vi.fn((_success: PositionCallback, error: PositionErrorCallback) => {
      error({ code: 1, PERMISSION_DENIED: 1, message: "denied" } as GeolocationPositionError);
    });
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });

    const { result } = renderHook(() => useGeolocation());

    await waitFor(() => expect(result.current.status).toBe("denied"));
  });

  it("resolves to a generic error for non-permission failures", async () => {
    const getCurrentPosition = vi.fn((_success: PositionCallback, error: PositionErrorCallback) => {
      error({
        code: 2,
        PERMISSION_DENIED: 1,
        message: "position unavailable",
      } as GeolocationPositionError);
    });
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });

    const { result } = renderHook(() => useGeolocation());

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current).toMatchObject({ status: "error", message: "position unavailable" });
  });

  it("resolves to unsupported when the Geolocation API is absent", async () => {
    vi.stubGlobal("navigator", {});

    const { result } = renderHook(() => useGeolocation());

    await waitFor(() => expect(result.current.status).toBe("unsupported"));
  });
});
