import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AlertBanner } from "../../src/components/AlertBanner";
import type { AlertResult } from "../../src/types/conditions";

describe("AlertBanner", () => {
  it("renders nothing when level is ok", () => {
    const alert: AlertResult = { level: "ok", reasons: [] };
    const { container } = render(<AlertBanner alert={alert} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a caution banner with role alert", () => {
    const alert: AlertResult = { level: "caution", reasons: ["Breezy conditions (45 km/h)"] };
    render(<AlertBanner alert={alert} />);

    const banner = screen.getByRole("alert");
    expect(banner).toBeVisible();
    expect(banner).toHaveTextContent("Caution");
    expect(banner).toHaveTextContent("Breezy conditions (45 km/h)");
    expect(banner.className).toContain("alert-banner--caution");
  });

  it("renders a warning banner listing every reason", () => {
    const alert: AlertResult = {
      level: "warning",
      reasons: ["Air quality is Unhealthy (AQI 165)", "Severe weather expected: Thunderstorm"],
    };
    render(<AlertBanner alert={alert} />);

    const banner = screen.getByRole("alert");
    expect(banner).toHaveTextContent("Warning");
    expect(banner).toHaveTextContent("Air quality is Unhealthy (AQI 165)");
    expect(banner).toHaveTextContent("Severe weather expected: Thunderstorm");
    expect(banner.className).toContain("alert-banner--warning");
  });
});
