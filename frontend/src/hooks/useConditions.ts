import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, getConditions, type Coordinates } from "../api/conditionsApi";
import { showConditionsNotification } from "../lib/notifications";
import type { AlertResult, ConditionsResponse } from "../types/conditions";
import type { GeolocationState } from "./useGeolocation";

type FetchStatus = "idle" | "loading" | "success" | "error";

interface UseConditionsResult {
  data: ConditionsResponse | null;
  status: FetchStatus;
  errorMessage: string | null;
  refetch: () => void;
}

function alertSignature(alert: AlertResult): string {
  return `${alert.level}:${alert.reasons.join("|")}`;
}

function resolveCoords(geolocation: GeolocationState, override: Coordinates | null): Coordinates | null {
  if (override) {
    return override;
  }
  return geolocation.status === "success" ? geolocation.coords : null;
}

/**
 * Fetches current conditions for either an explicit `override` location (set
 * when the user picks a place via search) or, when `override` is null, the
 * location resolved by `useGeolocation`. The override always wins so a
 * manually-selected place sticks across refreshes until it's cleared.
 */
export function useConditions(geolocation: GeolocationState, override: Coordinates | null): UseConditionsResult {
  const [data, setData] = useState<ConditionsResponse | null>(null);
  const [status, setStatus] = useState<FetchStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Guards against a slower, earlier request overwriting a later one, and
  // dedupes repeat notifications for an unchanged alert across refreshes.
  const latestRequestIdRef = useRef(0);
  const lastNotifiedSignatureRef = useRef<string | null>(null);

  const fetchConditions = useCallback(async (coords: Coordinates | null) => {
    const requestId = ++latestRequestIdRef.current;
    setStatus("loading");
    setErrorMessage(null);

    try {
      const result = await getConditions(coords);
      if (requestId !== latestRequestIdRef.current) {
        return;
      }
      setData(result);
      setStatus("success");

      if (result.alert.level === "ok") {
        // Clear so a *recurring* alert (e.g. AQI dips below the threshold
        // for one refresh, then crosses back) notifies again instead of
        // being silently deduped against a stale signature.
        lastNotifiedSignatureRef.current = null;
      } else {
        const signature = alertSignature(result.alert);
        if (signature !== lastNotifiedSignatureRef.current) {
          lastNotifiedSignatureRef.current = signature;
          showConditionsNotification(result.alert, result.location);
        }
      }
    } catch (error) {
      if (requestId !== latestRequestIdRef.current) {
        return;
      }
      setStatus("error");
      setErrorMessage(
        error instanceof ApiError ? error.message : "Something went wrong while checking conditions.",
      );
    }
  }, []);

  useEffect(() => {
    if (!override && (geolocation.status === "idle" || geolocation.status === "loading")) {
      return;
    }
    void fetchConditions(resolveCoords(geolocation, override));
  }, [geolocation, override, fetchConditions]);

  const refetch = useCallback(() => {
    void fetchConditions(resolveCoords(geolocation, override));
  }, [geolocation, override, fetchConditions]);

  return { data, status, errorMessage, refetch };
}
