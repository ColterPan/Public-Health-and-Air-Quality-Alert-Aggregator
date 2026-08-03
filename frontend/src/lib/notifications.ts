import type { AlertResult, LocationInfo } from "../types/conditions";

const NOTIFICATION_TAG = "air-quality-alert";

export function isNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!isNotificationSupported()) {
    return "denied";
  }
  if (Notification.permission !== "default") {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return "denied";
  }
}

function describeLocation(location: LocationInfo): string {
  return location.city ?? `${location.latitude.toFixed(2)}, ${location.longitude.toFixed(2)}`;
}

/**
 * Fires a native OS notification for a caution/warning alert. Returns null
 * (does nothing) when notifications aren't supported, permission hasn't been
 * granted, or the alert level is "ok" -- callers don't need to pre-check any
 * of that themselves.
 */
export function showConditionsNotification(
  alert: AlertResult,
  location: LocationInfo,
): Notification | null {
  if (!isNotificationSupported() || Notification.permission !== "granted") {
    return null;
  }
  if (alert.level === "ok") {
    return null;
  }

  const title = alert.level === "warning" ? "Air quality / weather warning" : "Air quality / weather caution";
  const body = alert.reasons.length > 0 ? alert.reasons.join(" ") : "Conditions may be a concern.";

  return new Notification(title, {
    body: `${describeLocation(location)}: ${body}`,
    tag: NOTIFICATION_TAG,
  });
}
