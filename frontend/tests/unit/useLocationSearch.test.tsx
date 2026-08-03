import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../src/api/apiError";

vi.mock("../../src/api/locationsApi", () => ({ searchLocations: vi.fn() }));

import { searchLocations } from "../../src/api/locationsApi";
import { useLocationSearch } from "../../src/hooks/useLocationSearch";

const SAMPLE_RESULTS = [
  { name: "Tokyo", country: "Japan", admin1: "Tokyo", latitude: 35.6895, longitude: 139.69171 },
];

describe("useLocationSearch", () => {
  beforeEach(() => {
    vi.mocked(searchLocations).mockReset();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not search for a query shorter than the minimum length", () => {
    const { result } = renderHook(() => useLocationSearch());

    act(() => {
      result.current.setQuery("a");
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(searchLocations).not.toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
    expect(result.current.results).toEqual([]);
  });

  it("debounces rapid query changes into a single search using the latest value", async () => {
    vi.mocked(searchLocations).mockResolvedValue(SAMPLE_RESULTS);
    const { result } = renderHook(() => useLocationSearch());

    act(() => {
      result.current.setQuery("To");
    });
    act(() => {
      vi.advanceTimersByTime(100);
    });
    act(() => {
      result.current.setQuery("Tok");
    });
    act(() => {
      vi.advanceTimersByTime(100);
    });
    act(() => {
      result.current.setQuery("Tokyo");
    });

    expect(searchLocations).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    expect(searchLocations).toHaveBeenCalledTimes(1);
    expect(searchLocations).toHaveBeenCalledWith("Tokyo");
  });

  it("populates results on success", async () => {
    vi.mocked(searchLocations).mockResolvedValue(SAMPLE_RESULTS);
    const { result } = renderHook(() => useLocationSearch());

    act(() => {
      result.current.setQuery("Tokyo");
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.results).toEqual(SAMPLE_RESULTS);
  });

  it("surfaces an ApiError message on failure", async () => {
    vi.mocked(searchLocations).mockRejectedValue(new ApiError("search broke"));
    const { result } = renderHook(() => useLocationSearch());

    act(() => {
      result.current.setQuery("Tokyo");
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.errorMessage).toBe("search broke");
  });

  it("falls back to a generic message for non-ApiError failures", async () => {
    vi.mocked(searchLocations).mockRejectedValue(new Error("weird"));
    const { result } = renderHook(() => useLocationSearch());

    act(() => {
      result.current.setQuery("Tokyo");
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.errorMessage).toBe("Location search failed.");
  });

  it("clears results and cancels a pending search when the query drops below the minimum length", () => {
    vi.mocked(searchLocations).mockResolvedValue(SAMPLE_RESULTS);
    const { result } = renderHook(() => useLocationSearch());

    act(() => {
      result.current.setQuery("Tokyo");
    });
    act(() => {
      result.current.setQuery("T");
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(searchLocations).not.toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
    expect(result.current.results).toEqual([]);
  });
});
