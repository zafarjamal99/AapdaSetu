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

test("community shows another citizen's SOS without exposing private details", async ({
  browser,
}) => {
  const a = await account(browser, "community-source");
  const b = await account(browser, "community-viewer");
  await report(a, "Private street name", true);
  const [item] = await reports(a);
  await b.setViewportSize({ width: 375, height: 812 });
  await hit(b, "Community reports & SOS");
  const card = b.getByRole("article").filter({ hasText: "#" + item.id + " ·" });
  await expect(card).toContainText("SOS");
  await expect(card).not.toContainText("Private street name");
  await expect(button(card, "Edit incident")).toHaveCount(0);
  await hit(card, "Show approximate area");
  await expect(
    b.locator(".community-map .leaflet-marker-icon").first(),
  ).toBeVisible();
  await b.getByText("Nearby alerts · Off").click();
  await b.context().clearPermissions();
  await b.context().grantPermissions([], { origin: new URL(b.url()).origin });
  await hit(b, "Enable nearby alerts");
  await expect(b.getByText(/location permission denied/i)).toBeVisible();
  await expect(card).toBeVisible();
  await b
    .context()
    .grantPermissions(["geolocation"], { origin: new URL(b.url()).origin });
  await hit(b, "Enable nearby alerts");
  await expect(b.getByText(/nearby urgent reports/)).toBeVisible();
  await hit(a, "Community reports & SOS");
  const own = a.locator("#summary-" + item.id);
  await own.getByText("Manage volunteer help").click();
  await hit(own, "Request volunteers");
  await expect(own).toContainText("Help needed");
  await hit(b, "Refresh feed");
  await card.getByText("Volunteer assistance").click({ timeout: 8000 });
  await expect(button(card, "Offer help")).toBeDisabled();
  await card.getByLabel(/Share my email/).check();
  await hit(card, "Offer help");
  await expect(card).toContainText("Your offer is active");
  await hit(a, "Refresh feed");
  await expect(own).toContainText("1 offer");
  await card.getByText("Flag a concern").click();
  await hit(card, "Send for review");
  await expect(card).toContainText("Flag submitted");
  const op = await account(browser, "community-review", "rescue");
  await hit(op, "Community reports & SOS");
  await hit(op, "Review");
  const decision = op.locator("#summary-" + item.id);
  await expect(decision).toContainText("Inaccurate flags");
  await decision.getByText("Operator review", { exact: true }).click();
  await decision.getByLabel(/Review evidence/).fill("Synthetic test evidence");

  await hit(decision, "Save decision");
  await expect(decision).toHaveCount(0);
  await hit(b, "Refresh feed");
  await expect(card).toContainText("Operator verified");
  await hit(op, "Help");
  await hit(decision, "View volunteer contacts");
  await expect(decision).toContainText("community-viewer@example.org");
  await expect(own).not.toContainText("community-viewer@example.org");
  await card.getByText("Your offer is active").click();
  await hit(card, "Withdraw offer");
  await expect(card).toContainText("0 offers");
  await hit(op, "Refresh feed");
  await expect(decision).not.toContainText("community-viewer@example.org");
  await op.context().close();
  expect(
    await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  await hit(b, "Back to incidents");
  expect(await reports(b)).toHaveLength(0);
  await a.context().close();
  await b.context().close();
});
