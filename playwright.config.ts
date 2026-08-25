import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1, // one prod server + SQLite: run serially for determinism
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  webServer: {
    // Production server + isolated DB: deterministic, no cold-compile flakiness.
    command: "npx prisma migrate deploy && npm run build && npx next start -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 240_000,
    env: { DATABASE_URL: "file:./prisma/e2e.db", NODE_ENV: "production", AUTH_RATE_LIMIT: "1000", GITHUB_MOCK: "1", MAIL_DEV_ECHO: "1" },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
