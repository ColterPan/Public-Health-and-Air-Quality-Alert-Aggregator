import { expect, test } from "@playwright/test";
import goodFixture from "./fixtures/conditions-good.json" with { type: "json" };

test.use({
  geolocation: { latitude: 1.35, longitude: 103.82 },
  permissions: ["geolocation"],
});

test("loads and shows current conditions with no alert banner", async ({ page }) => {
  await page.route("**/api/conditions**", async (route) => {
    await route.fulfill({ json: goodFixture });
  });

  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Air Quality & Weather Alert" })).toBeVisible();
  await expect(page.getByText("Clear sky")).toBeVisible();
  await expect(page.getByText("42")).toBeVisible();
  await expect(page.getByText("Good")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
