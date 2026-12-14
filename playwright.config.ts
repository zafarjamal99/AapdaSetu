import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";

const local = resolve(
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python",
);
process.env.TEST_PYTHON = existsSync(local) ? local : "python";
// Workers inherit this path. Never point the role management CLI at a developer database.
process.env.TEST_DATABASE ??= resolve(".e2e", randomUUID() + ".db");
const baseURL = "http://127.0.0.1:8746";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 100_000,
  expect: { timeout: 8000 },
  reporter: "list",
  use: {
    baseURL,
    viewport: { width: 1440, height: 940 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      '"' +
      process.env.TEST_PYTHON +
      '" -m uvicorn backend.main:app --host 127.0.0.1 --port 8746 --no-access-log --no-proxy-headers',
    url: baseURL + "/api/health",
    env: {
      AAPDA_ENV: "development",
      AAPDA_ORIGIN: "",
      AAPDA_DB: process.env.TEST_DATABASE,
    },
    reuseExistingServer: false,
    stderr: process.env.TEST_LOGS ? "pipe" : "ignore",
  },
});
