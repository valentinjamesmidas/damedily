import { defineConfig, devices } from "@playwright/test";

function e2eEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (typeof value === "string") env[key] = value;
  }
  env.NEXT_PUBLIC_UI_FIXTURES = "1";
  env.NEXT_PUBLIC_PHOTO_SEARCH = "1";
  env.XAI_API_KEY = "";
  env.NEXT_PUBLIC_SUPABASE_URL = "";
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "";
  env.SUPABASE_URL = "";
  env.SUPABASE_SERVICE_ROLE_KEY = "";
  return env;
}

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3000",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: e2eEnv(),
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
