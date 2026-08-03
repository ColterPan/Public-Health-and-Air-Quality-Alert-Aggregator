import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AqiBadge } from "../../src/components/AqiBadge";

describe("AqiBadge", () => {
  it.each([
    [50, "Good"],
    [51, "Moderate"],
    [100, "Moderate"],
    [101, "Unhealthy for Sensitive Groups"],
    [150, "Unhealthy for Sensitive Groups"],
    [151, "Unhealthy"],
    [200, "Unhealthy"],
    [201, "Very Unhealthy"],
    [300, "Very Unhealthy"],
    [301, "Hazardous"],
  ])("renders AQI %i as %s", (usAqi, category) => {
    render(<AqiBadge usAqi={usAqi} category={category} categoryColor="green" />);
    expect(screen.getByText(String(usAqi))).toBeInTheDocument();
    expect(screen.getByText(category)).toBeInTheDocument();
  });

  it("renders gracefully when AQI data is missing", () => {
    render(<AqiBadge usAqi={null} category={null} categoryColor={null} />);
    expect(screen.getByText("--")).toBeInTheDocument();
    expect(screen.getByText("Unknown")).toBeInTheDocument();
  });

  it("applies a background color derived from categoryColor", () => {
    render(<AqiBadge usAqi={42} category="Good" categoryColor="green" />);
    const badge = screen.getByText("42").closest(".aqi-badge");
    expect(badge).not.toBeNull();
    expect((badge as HTMLElement).style.backgroundColor).not.toBe("");
  });
});
