import type { AlertResult } from "../types/conditions";

interface AlertBannerProps {
  alert: AlertResult;
}

export function AlertBanner({ alert }: AlertBannerProps) {
  if (alert.level === "ok") {
    return null;
  }

  const toneClass = alert.level === "warning" ? "alert-banner--warning" : "alert-banner--caution";
  const heading = alert.level === "warning" ? "Warning" : "Caution";

  return (
    <div className={`alert-banner ${toneClass}`} role="alert">
      <strong className="alert-banner__heading">{heading}</strong>
      <ul className="alert-banner__reasons">
        {alert.reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
    </div>
  );
}
