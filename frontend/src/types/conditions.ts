import { z } from "zod";

// Mirrors backend/src/app/models.py -- these Zod schemas are the single
// source of truth for both the TS types (via z.infer) and runtime
// validation of whatever the backend actually sends back, so a contract
// drift fails loudly with a clear error instead of corrupting the UI.

export const locationSourceSchema = z.enum(["browser", "ip", "fallback"]);

export const locationInfoSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  source: locationSourceSchema,
  city: z.string().nullable(),
  is_fallback: z.boolean(),
});

export const weatherResultSchema = z.object({
  temperature_c: z.number().nullable(),
  wind_speed_kmh: z.number().nullable(),
  weather_code: z.number().nullable(),
  description: z.string().nullable(),
  error: z.string().nullable(),
});

export const airQualityResultSchema = z.object({
  us_aqi: z.number().nullable(),
  european_aqi: z.number().nullable(),
  pm2_5: z.number().nullable(),
  pm10: z.number().nullable(),
  ozone: z.number().nullable(),
  category: z.string().nullable(),
  category_color: z.string().nullable(),
  error: z.string().nullable(),
});

export const alertLevelSchema = z.enum(["ok", "caution", "warning"]);

export const alertResultSchema = z.object({
  level: alertLevelSchema,
  reasons: z.array(z.string()),
});

export const conditionsResponseSchema = z.object({
  location: locationInfoSchema,
  weather: weatherResultSchema,
  air_quality: airQualityResultSchema,
  alert: alertResultSchema,
  partial: z.boolean(),
  fetched_at: z.string(),
});

export type LocationSource = z.infer<typeof locationSourceSchema>;
export type LocationInfo = z.infer<typeof locationInfoSchema>;
export type WeatherResult = z.infer<typeof weatherResultSchema>;
export type AirQualityResult = z.infer<typeof airQualityResultSchema>;
export type AlertLevel = z.infer<typeof alertLevelSchema>;
export type AlertResult = z.infer<typeof alertResultSchema>;
export type ConditionsResponse = z.infer<typeof conditionsResponseSchema>;
