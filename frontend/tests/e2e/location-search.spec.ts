import { expect, test } from "@playwright/test";
import goodFixture from "./fixtures/conditions-good.json" with { type: "json" };
import tokyoFixture from "./fixtures/conditions-tokyo.json" with { type: "json" };

test.use({
  geolocation: { latitude: 1.35, longitude: 103.82 },
  permissions: ["geolocation"],
});

test("searching and selecting a location switches the displayed conditions, and reverting goes back", async ({
  page,
}) => {
  await page.route("**/api/locations/search**", async (route) => {
    await route.fulfill({
      json: {
        results: [{ name: "Tokyo", country: "Japan", admin1: "Tokyo", latitude: 35.6895, longitude: 139.69171 }],
        error: null,
      },
    });
  });

  await page.route("**/api/conditions**", async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("lat") === "35.6895") {
      await route.fulfill({ json: tokyoFixture });
    } else {
      await route.fulfill({ json: goodFixture });
    }
  });

  await page.goto("/");

  // Initial geolocated load shows the Singapore fixture.
  await expect(page.getByText("Clear sky")).toBeVisible();

  await page.getByLabel("Search for a location").fill("Tokyo");
  const tokyoOption = page.getByRole("button", { name: "Tokyo, Tokyo, Japan" });
  // Generous timeout: this waits out the 400ms search debounce plus a fetch,
  // which under parallel-worker CPU contention can take noticeably longer
  // than the default 5s assertion timeout even though the app itself is
  // behaving correctly.
  await expect(tokyoOption).toBeVisible({ timeout: 10000 });
  await tokyoOption.click();

  // Selecting the search result switches to Tokyo's conditions and label.
  await expect(page.getByRole("heading", { name: "Tokyo, Tokyo, Japan" })).toBeVisible({ timeout: 10000 });
  await expect(page.getByText("Partly cloudy")).toBeVisible({ timeout: 10000 });

  const useMyLocationButton = page.getByRole("button", { name: "Use my location instead" });
  await expect(useMyLocationButton).toBeVisible();
  await useMyLocationButton.click();

  // Reverting goes back to the geolocated (Singapore) conditions.
  await expect(page.getByText("Clear sky")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tokyo, Tokyo, Japan" })).toHaveCount(0);
  await expect(useMyLocationButton).toHaveCount(0);
});
