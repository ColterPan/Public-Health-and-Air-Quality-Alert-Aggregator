import { useEffect, useState } from "react";
import "./index.css";
import type { Coordinates } from "./api/conditionsApi";
import { AlertBanner } from "./components/AlertBanner";
import { ConditionsCard } from "./components/ConditionsCard";
import { ErrorState } from "./components/ErrorState";
import { LoadingState } from "./components/LoadingState";
import { LocationSearch } from "./components/LocationSearch";
import { RefreshButton } from "./components/RefreshButton";
import { useConditions } from "./hooks/useConditions";
import { useGeolocation } from "./hooks/useGeolocation";
import { isNotificationSupported, requestNotificationPermission } from "./lib/notifications";
import type { LocationSearchResult } from "./types/locations";

type NotificationStatus = NotificationPermission | "unsupported";

interface SelectedLocation extends Coordinates {
  label: string;
}

function formatSelectedLabel(result: LocationSearchResult): string {
  return [result.name, result.admin1, result.country].filter((part): part is string => Boolean(part)).join(", ");
}

export function App() {
  const geolocation = useGeolocation();
  const [selectedLocation, setSelectedLocation] = useState<SelectedLocation | null>(null);
  // Pass the state object straight through: its identity is stable between
  // renders, and `SelectedLocation` already satisfies `Coordinates`.
  const { data, status, errorMessage, refetch } = useConditions(geolocation, selectedLocation);

  const [notificationStatus, setNotificationStatus] = useState<NotificationStatus>(() =>
    isNotificationSupported() ? Notification.permission : "unsupported",
  );

  useEffect(() => {
    if (isNotificationSupported() && Notification.permission === "default") {
      void requestNotificationPermission().then(setNotificationStatus);
    }
  }, []);

  const handleEnableNotifications = (): void => {
    void requestNotificationPermission().then(setNotificationStatus);
  };

  const handleSelectLocation = (result: LocationSearchResult): void => {
    setSelectedLocation({
      latitude: result.latitude,
      longitude: result.longitude,
      label: formatSelectedLabel(result),
    });
  };

  const handleUseMyLocation = (): void => {
    setSelectedLocation(null);
  };

  const isLocating = !selectedLocation && (geolocation.status === "idle" || geolocation.status === "loading");
  const isLoading = isLocating || status === "loading" || status === "idle";

  return (
    <main className="app">
      <header className="app__header">
        <h1>Air Quality &amp; Weather Alert</h1>
        <div className="app__header-actions">
          {notificationStatus === "default" && (
            <button type="button" onClick={handleEnableNotifications}>
              Enable notifications
            </button>
          )}
          <RefreshButton onRefresh={refetch} disabled={isLoading} />
        </div>
      </header>

      <section className="app__location-picker">
        <LocationSearch onSelect={handleSelectLocation} />
        {selectedLocation && (
          <p className="app__selected-location">
            Showing <strong>{selectedLocation.label}</strong>.{" "}
            <button type="button" className="app__link-button" onClick={handleUseMyLocation}>
              Use my location instead
            </button>
          </p>
        )}
      </section>

      {isLoading && <LoadingState message={isLocating ? "Locating you…" : "Checking conditions…"} />}

      {!isLoading && status === "error" && (
        <ErrorState message={errorMessage ?? "Something went wrong."} onRetry={refetch} />
      )}

      {!isLoading && status === "success" && data && (
        <>
          <AlertBanner alert={data.alert} />
          <ConditionsCard data={data} locationLabelOverride={selectedLocation?.label} />
        </>
      )}
    </main>
  );
}

export default App;
