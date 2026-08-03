import { expect, test } from "@playwright/test";
import badFixture from "./fixtures/conditions-bad.json" with { type: "json" };

test.use({
  geolocation: { latitude: 1.35, longitude: 103.82 },
  permissions: ["geolocation"],
});

test("shows a warning alert banner when conditions are bad", async ({ page }) => {
  await page.route("**/api/conditions**", async (route) => {
    await route.fulfill({ json: badFixture });
  });

  await page.goto("/");

  const banner = page.getByRole("alert");
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("Warning");
  await expect(banner).toContainText("Air quality is Unhealthy (AQI 165)");
  await expect(banner).toContainText("Severe weather expected: Thunderstorm");
});
