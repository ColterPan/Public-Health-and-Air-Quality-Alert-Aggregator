import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ConditionsCard } from "../../src/components/ConditionsCard";
import type { ConditionsResponse } from "../../src/types/conditions";

const baseResponse: ConditionsResponse = {
  location: { latitude: 1.35, longitude: 103.82, source: "browser", city: null, is_fallback: false },
  weather: {
    temperature_c: 28.5,
    wind_speed_kmh: 12.0,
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

describe("ConditionsCard", () => {
  it("renders coordinates when no city is known", () => {
    render(<ConditionsCard data={baseResponse} />);
    expect(screen.getByText("1.35, 103.82")).toBeInTheDocument();
  });

  it("renders the city name when known", () => {
    const data: ConditionsResponse = {
      ...baseResponse,
      location: { ...baseResponse.location, city: "Singapore" },
    };
    render(<ConditionsCard data={data} />);
    expect(screen.getByText("Singapore")).toBeInTheDocument();
  });

  it("prefers locationLabelOverride over both city and coordinates", () => {
    const data: ConditionsResponse = {
      ...baseResponse,
      location: { ...baseResponse.location, city: "Singapore" },
    };
    render(<ConditionsCard data={data} locationLabelOverride="Tokyo, Tokyo, Japan" />);
    expect(screen.getByText("Tokyo, Tokyo, Japan")).toBeInTheDocument();
    expect(screen.queryByText("Singapore")).not.toBeInTheDocument();
  });

  it("formats temperature and wind speed", () => {
    render(<ConditionsCard data={baseResponse} />);
    expect(screen.getByText("28.5°C")).toBeInTheDocument();
    expect(screen.getByText("Wind: 12 km/h")).toBeInTheDocument();
  });

  it("shows placeholders instead of crashing when weather data is missing", () => {
    const data: ConditionsResponse = {
      ...baseResponse,
      weather: {
        temperature_c: null,
        wind_speed_kmh: null,
        weather_code: null,
        description: null,
        error: "Weather service unavailable",
      },
    };
    render(<ConditionsCard data={data} />);
    expect(screen.getAllByText("--")).toHaveLength(1);
    expect(screen.getByText("Wind: --")).toBeInTheDocument();
    expect(screen.getByText("Unknown conditions")).toBeInTheDocument();
  });

  it("shows a partial-data notice only when partial is true", () => {
    const { rerender } = render(<ConditionsCard data={baseResponse} />);
    expect(screen.queryByText(/could not be loaded/i)).not.toBeInTheDocument();

    rerender(<ConditionsCard data={{ ...baseResponse, partial: true }} />);
    expect(screen.getByText(/could not be loaded/i)).toBeInTheDocument();
  });

  it("shows an approximate-location notice when source is ip", () => {
    const data: ConditionsResponse = {
      ...baseResponse,
      location: { ...baseResponse.location, source: "ip" },
    };
    render(<ConditionsCard data={data} />);
    expect(screen.getByText(/approximate/i)).toBeInTheDocument();
  });

  it("shows a fallback notice when source is fallback", () => {
    const data: ConditionsResponse = {
      ...baseResponse,
      location: { ...baseResponse.location, source: "fallback", is_fallback: true, city: "Singapore" },
    };
    render(<ConditionsCard data={data} />);
    expect(screen.getByText(/showing Singapore instead/i)).toBeInTheDocument();
  });
});
