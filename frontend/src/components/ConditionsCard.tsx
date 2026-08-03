import { AqiBadge } from "./AqiBadge";
import type { ConditionsResponse } from "../types/conditions";

interface ConditionsCardProps {
  data: ConditionsResponse;
}

const LOCATION_SOURCE_NOTICE: Record<string, string> = {
  ip: "Using an approximate (IP-based) location.",
  fallback: "Could not determine your location; showing Singapore instead.",
};

export function ConditionsCard({ data }: ConditionsCardProps) {
  const { location, weather, air_quality: airQuality, partial } = data;
  const locationLabel = location.city ?? `${location.latitude.toFixed(2)}, ${location.longitude.toFixed(2)}`;
  const sourceNotice = LOCATION_SOURCE_NOTICE[location.source];

  return (
    <section className="conditions-card">
      <h2 className="conditions-card__location">{locationLabel}</h2>
      {sourceNotice && <p className="conditions-card__notice">{sourceNotice}</p>}
      {partial && (
        <p className="conditions-card__notice conditions-card__notice--warning">
          Some data could not be loaded from upstream services.
        </p>
      )}

      <div className="conditions-card__row">
        <div className="conditions-card__weather">
          <p className="conditions-card__temp">
            {weather.temperature_c !== null ? `${weather.temperature_c.toFixed(1)}°C` : "--"}
          </p>
          <p>{weather.description ?? "Unknown conditions"}</p>
          <p className="conditions-card__wind">
            Wind: {weather.wind_speed_kmh !== null ? `${weather.wind_speed_kmh.toFixed(0)} km/h` : "--"}
          </p>
        </div>

        <AqiBadge
          usAqi={airQuality.us_aqi}
          category={airQuality.category}
          categoryColor={airQuality.category_color}
        />
      </div>
    </section>
  );
}
