import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  // Capped rather than "all cores": with only a handful of spec files,
  // running many Chromium instances at once on a modest machine causes CPU
  // contention that can push a legitimately-passing test past its assertion
  // timeout. Two workers still parallelizes without starving any one test.
  workers: 2,
  // A small local retry allowance absorbs incidental resource-contention
  // flakes (e.g. running right after a build/lint/typecheck pass) without
  // masking a genuinely broken test, which would still fail after retrying.
  retries: process.env.CI ? 2 : 1,
  reporter: "html",
  use: {
    baseURL: "http://localhost:4173",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run preview",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
  },
});
