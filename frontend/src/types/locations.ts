import { z } from "zod";

// Mirrors backend/src/app/models.py's LocationSearchResult/Response.

export const locationSearchResultSchema = z.object({
  name: z.string(),
  country: z.string().nullable(),
  admin1: z.string().nullable(),
  latitude: z.number(),
  longitude: z.number(),
});

export const locationSearchResponseSchema = z.object({
  results: z.array(locationSearchResultSchema),
  error: z.string().nullable(),
});

export type LocationSearchResult = z.infer<typeof locationSearchResultSchema>;
export type LocationSearchResponse = z.infer<typeof locationSearchResponseSchema>;
