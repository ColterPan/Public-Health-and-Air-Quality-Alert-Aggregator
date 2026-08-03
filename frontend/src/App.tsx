import { useEffect, useState } from "react";
import "./index.css";
import { AlertBanner } from "./components/AlertBanner";
import { ConditionsCard } from "./components/ConditionsCard";
import { ErrorState } from "./components/ErrorState";
import { LoadingState } from "./components/LoadingState";
import { RefreshButton } from "./components/RefreshButton";
import { useConditions } from "./hooks/useConditions";
import { useGeolocation } from "./hooks/useGeolocation";
import { isNotificationSupported, requestNotificationPermission } from "./lib/notifications";

type NotificationStatus = NotificationPermission | "unsupported";

export function App() {
  const geolocation = useGeolocation();
  const { data, status, errorMessage, refetch } = useConditions(geolocation);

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

  const isLocating = geolocation.status === "idle" || geolocation.status === "loading";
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

      {isLoading && <LoadingState message={isLocating ? "Locating you…" : "Checking conditions…"} />}

      {!isLoading && status === "error" && (
        <ErrorState message={errorMessage ?? "Something went wrong."} onRetry={refetch} />
      )}

      {!isLoading && status === "success" && data && (
        <>
          <AlertBanner alert={data.alert} />
          <ConditionsCard data={data} />
        </>
      )}
    </main>
  );
}

export default App;
