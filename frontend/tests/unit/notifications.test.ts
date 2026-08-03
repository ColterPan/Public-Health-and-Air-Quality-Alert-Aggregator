import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isNotificationSupported,
  requestNotificationPermission,
  showConditionsNotification,
} from "../../src/lib/notifications";
import type { AlertResult, LocationInfo } from "../../src/types/conditions";

interface StubNotificationInstance {
  title: string;
  options?: NotificationOptions;
}

function createNotificationStub(permission: NotificationPermission, requestResult?: NotificationPermission) {
  const instances: StubNotificationInstance[] = [];
  const requestPermission = vi.fn(async () => requestResult ?? permission);

  class StubNotification {
    static permission = permission;
    static requestPermission = requestPermission;
    constructor(title: string, options?: NotificationOptions) {
      instances.push({ title, options });
    }
  }

  return { StubNotification, instances, requestPermission };
}

const location: LocationInfo = {
  latitude: 1.35,
  longitude: 103.82,
  source: "browser",
  city: "Singapore",
  is_fallback: false,
};

describe("notifications", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("isNotificationSupported", () => {
    it("returns false when the Notification API is not defined", () => {
      expect(isNotificationSupported()).toBe(false);
    });

    it("returns true when the Notification API is defined", () => {
      const { StubNotification } = createNotificationStub("default");
      vi.stubGlobal("Notification", StubNotification);
      expect(isNotificationSupported()).toBe(true);
    });
  });

  describe("requestNotificationPermission", () => {
    it("returns denied when unsupported", async () => {
      expect(await requestNotificationPermission()).toBe("denied");
    });

    it("requests permission when not yet decided", async () => {
      const { StubNotification, requestPermission } = createNotificationStub("default", "granted");
      vi.stubGlobal("Notification", StubNotification);

      const result = await requestNotificationPermission();

      expect(requestPermission).toHaveBeenCalledOnce();
      expect(result).toBe("granted");
    });

    it("does not re-request when permission was already decided", async () => {
      const { StubNotification, requestPermission } = createNotificationStub("granted");
      vi.stubGlobal("Notification", StubNotification);

      const result = await requestNotificationPermission();

      expect(requestPermission).not.toHaveBeenCalled();
      expect(result).toBe("granted");
    });

    it("returns denied when the browser throws while requesting permission", async () => {
      class ThrowingNotification {
        static permission: NotificationPermission = "default";
        static requestPermission = vi.fn(async () => {
          throw new Error("blocked by browser policy");
        });
      }
      vi.stubGlobal("Notification", ThrowingNotification);

      const result = await requestNotificationPermission();

      expect(result).toBe("denied");
    });
  });

  describe("showConditionsNotification", () => {
    it("does nothing when unsupported", () => {
      const alert: AlertResult = { level: "warning", reasons: ["Bad air"] };
      expect(showConditionsNotification(alert, location)).toBeNull();
    });

    it("does nothing when permission was not granted", () => {
      const { StubNotification, instances } = createNotificationStub("denied");
      vi.stubGlobal("Notification", StubNotification);

      const alert: AlertResult = { level: "warning", reasons: ["Bad air"] };
      expect(showConditionsNotification(alert, location)).toBeNull();
      expect(instances).toHaveLength(0);
    });

    it("does nothing when the alert level is ok", () => {
      const { StubNotification, instances } = createNotificationStub("granted");
      vi.stubGlobal("Notification", StubNotification);

      const alert: AlertResult = { level: "ok", reasons: [] };
      expect(showConditionsNotification(alert, location)).toBeNull();
      expect(instances).toHaveLength(0);
    });

    it("constructs a notification with the location and reasons for a warning alert", () => {
      const { StubNotification, instances } = createNotificationStub("granted");
      vi.stubGlobal("Notification", StubNotification);

      const alert: AlertResult = { level: "warning", reasons: ["Air quality is Unhealthy (AQI 165)"] };
      const result = showConditionsNotification(alert, location);

      expect(result).toBeInstanceOf(StubNotification);
      expect(instances).toHaveLength(1);
      expect(instances[0].title.toLowerCase()).toContain("warning");
      expect(instances[0].options?.body).toContain("Singapore");
      expect(instances[0].options?.body).toContain("Air quality is Unhealthy (AQI 165)");
    });
  });
});
