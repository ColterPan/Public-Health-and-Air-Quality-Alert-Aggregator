import { AqiBadge } from "./AqiBadge";
import type { ConditionsResponse } from "../types/conditions";

interface ConditionsCardProps {
  data: ConditionsResponse;
  /** Overrides the displayed location name -- used when the conditions were
   * fetched for a manually searched/selected place rather than the
   * detected/geolocated one, since the backend has no way to know that a
   * client-supplied lat/lon came from a search pick vs. real geolocation. */
  locationLabelOverride?: string;
}

const LOCATION_SOURCE_NOTICE: Record<string, string> = {
  ip: "Using an approximate (IP-based) location.",
  fallback: "Could not determine your location; showing Singapore instead.",
};

export function ConditionsCard({ data, locationLabelOverride }: ConditionsCardProps) {
  const { location, weather, air_quality: airQuality, partial } = data;
  const locationLabel =
    locationLabelOverride ??
    location.city ??
    `${location.latitude.toFixed(2)}, ${location.longitude.toFixed(2)}`;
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
