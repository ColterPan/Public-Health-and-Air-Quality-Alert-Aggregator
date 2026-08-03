import { conditionsResponseSchema, type ConditionsResponse } from "../types/conditions";
import { getApiBaseUrl } from "./apiBase";
import { ApiError } from "./apiError";

export { ApiError } from "./apiError";

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export async function getConditions(coords: Coordinates | null): Promise<ConditionsResponse> {
  const url = new URL("/api/conditions", getApiBaseUrl());
  if (coords) {
    url.searchParams.set("lat", String(coords.latitude));
    url.searchParams.set("lon", String(coords.longitude));
  }

  let response: Response;
  try {
    response = await fetch(url.toString());
  } catch {
    throw new ApiError("Could not reach the backend server. Make sure it's running, then try again.");
  }

  if (!response.ok) {
    throw new ApiError(`The backend returned an unexpected error (status ${response.status}).`);
  }

  const body: unknown = await response.json();
  const parsed = conditionsResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError("The backend returned data in an unexpected shape.");
  }

  return parsed.data;
}
