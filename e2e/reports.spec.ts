import { test, expect } from "@playwright/test";
import {
  account,
  button,
  errors,
  headers,
  hit,
  inspect,
  password,
  record,
  report,
  reports,
  shot,
} from "./helpers";

test.afterEach(() => expect(errors.splice(0)).toEqual([]));
test("citizen registration, photo report, SOS receipt and new session", async ({
  page,
}) => {
  inspect(page);
  await page.goto("/");
  await expect(button(page, "Create account")).toBeVisible();
  await shot(page, "sign-in");
  await hit(page, "Create account");
  const credentials = async () => {
    await page.getByLabel("Email").fill("citizen@example.org");
    await page.locator("input[name=password]").fill(password);
  };
  await credentials();
  const registration = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/register") &&
      response.request().method() === "POST",
  );
  await hit(page, "Create account");
  expect((await registration).status()).toBe(201);
  await report(page, "Bridge access check", false, true);
  await record(page, "Bridge access check").click();
  await expect(page.getByAltText("Incident attachment")).toBeVisible();
  await hit(page, "All incidents");
  await report(page, "Assistance request", true);
  await expect(record(page, "Assistance request")).toContainText("Reported");
  const data = await reports(page);
  expect(data).toHaveLength(2);
  expect(data.find((x: { sos: boolean }) => x.sos)).toMatchObject({
    status: "reported",
    severity: "critical",
  });
  await hit(page, "Sign out");
  await expect(button(page, "Sign in")).toBeVisible();
  await credentials();
  await hit(page, "Sign in");
  await expect(record(page, "Assistance request")).toBeVisible();
  expect((await page.request.get("/api/users")).status()).toBe(403);
});

test("offline reload, queued SOS with photo, reconnect and single receipt", async ({
  browser,
}) => {
  const page = await account(browser, "disconnected");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.context().setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await report(page, "Offline SOS", true, true);
  await expect(page.getByText(/1 pending/)).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByText(/1 pending/)).toBeVisible();
  await shot(page, "outbox");
  await page.context().setOffline(false);
  await expect(record(page, "Offline SOS")).toBeVisible();
  await expect(page.getByText(/1 pending/)).toHaveCount(0);
  await page.reload();
  await expect(record(page, "Offline SOS")).toHaveCount(1);
  expect(await reports(page)).toMatchObject([
    { sos: true, has_image: true, status: "reported" },
  ]);
  expect(
    await page.evaluate(async () =>
      (
        await Promise.all(
          (await caches.keys()).map(async (k) =>
            (await (await caches.open(k)).keys()).some((r) =>
              r.url.includes("/api/"),
            ),
          ),
        )
      ).some(Boolean),
    ),
  ).toBe(false);
  await page.close();
});

test("lost response, account switch and safe retry retain a single database row", async ({
  browser,
}) => {
  const page = await account(browser, "original", "citizen", "block");
  await page.route("**/api/incidents", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const result = await route.fetch();
    expect(result.ok()).toBeTruthy();
    await route.abort("failed");
  });
  await report(page, "Uncertain response", true);
  await expect(page.getByText(/1 pending/)).toBeVisible();
  await page.unroute("**/api/incidents");
  const first = await reports(page);
  expect(first).toHaveLength(1);
  const other = await page.request.post("/api/register", {
    headers,
    data: { email: "other@example.org", password },
  });
  expect(other.ok()).toBeTruthy();
  await hit(page, "Retry sync");
  await expect(page.getByText(/1 pending/)).toBeVisible();
  expect(await reports(page)).toEqual([]);
  const login = await page.request.post("/api/login", {
    headers,
    data: { email: "original@example.org", password },
  });
  expect(login.ok()).toBeTruthy();
  await page.reload();
  await expect(record(page, "Uncertain response")).toBeVisible();
  await expect(page.getByText(/1 pending/)).toHaveCount(0);
  expect(await reports(page)).toEqual(first);
  await page.close();
});

test("a pending photo cannot block SOS and denied storage permits online reporting", async ({
  browser,
}) => {
  const page = await account(browser, "slow-photo", "citizen", "block");
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  let markStarted!: () => void;
  const started = new Promise<void>((resolve) => {
    markStarted = resolve;
  });
  await page.route("**/api/incidents/*/image", async (route) => {
    if (route.request().method() === "POST") {
      markStarted();
      await gate;
    }
    await route.continue();
  });
  try {
    await report(page, "Pending photo", false, true);
    await started;
    await report(page, "Urgent while uploading", true);
    await expect(record(page, "Urgent while uploading")).toBeVisible();
    expect(await reports(page)).toHaveLength(2);
  } finally {
    resume();
  }
  await expect(page.getByText(/1 pending/)).toHaveCount(0);
  await expect
    .poll(async () =>
      (await reports(page)).some((r: { has_image: boolean }) => r.has_image),
    )
    .toBe(true);
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw new DOMException("unavailable", "SecurityError");
      },
    });
  });
  await page.reload();
  await expect(page.getByText(/Device storage unavailable/)).toBeVisible();
  await page.route("**/api/incidents", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await report(page, "No device storage", true);
  await expect(page.getByText(/Some items are only in memory/)).toBeVisible();
  await page.unroute("**/api/incidents");
  await hit(page, "Retry sync");
  await expect(record(page, "No device storage")).toHaveCount(1);
  await expect(page.getByText(/1 pending/)).toHaveCount(0);
  await page.context().setOffline(true);
  await hit(page, "SOS");
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Latitude").fill("20.3");
  await dialog.getByLabel("Longitude").fill("85.82");
  await hit(dialog, "Send SOS");
  await expect(dialog.getByRole("alert")).toContainText("not sent or saved");
  await page.close();
});
