import { locationSearchResponseSchema, type LocationSearchResult } from "../types/locations";
import { getApiBaseUrl } from "./apiBase";
import { ApiError } from "./apiError";

export async function searchLocations(query: string): Promise<LocationSearchResult[]> {
  const url = new URL("/api/locations/search", getApiBaseUrl());
  url.searchParams.set("query", query);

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
  const parsed = locationSearchResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError("The backend returned data in an unexpected shape.");
  }

  if (parsed.data.error) {
    throw new ApiError(parsed.data.error);
  }

  return parsed.data.results;
}
