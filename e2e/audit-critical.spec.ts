import { test, expect } from "@playwright/test";
import {
  account,
  button,
  errors,
  headers,
  hit,
  nav,
  record,
  report,
  reports,
} from "./helpers";

test.afterEach(() => expect(errors.splice(0)).toEqual([]));

test("map selection, record search and direct role boundaries", async ({
  browser,
}) => {
  const citizen = await account(browser, "audit-resident");
  const peer = await account(browser, "audit-neighbor");
  await hit(citizen, "Report incident");
  const form = citizen.getByRole("dialog");
  await hit(form, "Submit report");
  await expect(form).toBeVisible();
  expect(await reports(citizen)).toEqual([]);
  await form.getByLabel("Title").fill("Audit bridge notice");
  await form.getByLabel("Details").fill("Audit-only observation");
  await form.getByLabel("Category").selectOption("flood");
  await form.getByLabel("Severity").selectOption("low");
  await form.locator(".leaflet-container").click();
  const latitude = Number(
    await form.getByLabel("Latitude", { exact: true }).inputValue(),
  );
  const longitude = Number(
    await form.getByLabel("Longitude", { exact: true }).inputValue(),
  );
  expect(latitude).toBeCloseTo(20.2961, 1);
  expect(longitude).toBeCloseTo(85.8245, 1);
  await hit(form, "Submit report");
  await expect(form).toBeHidden();
  await report(citizen, "Audit urgent notice", true);
  const list = citizen.locator("button.list-item");
  await expect(list).toHaveCount(2);
  await expect
    .poll(async () =>
      citizen.locator(".leaflet-marker-icon").evaluateAll((markers) => {
        const z = (kind: string) =>
          Number(
            (
              markers.find((m) => m.classList.contains(kind)) as
                HTMLElement | undefined
            )?.style.zIndex,
          );
        return z("critical") > z("low");
      }),
    )
    .toBeTruthy();
  await expect(list.first()).toContainText("Audit urgent notice");
  const search = citizen.getByRole("searchbox", { name: "Search incidents" });
  await search.fill("bridge");
  await expect(list).toHaveCount(1);
  await expect(list.first()).toContainText("Audit bridge notice");
  await search.fill("flood");
  await expect(list).toHaveCount(1);
  await expect(list.first()).toContainText("Flood");
  const marker = citizen
    .locator(".leaflet-marker-icon")
    .filter({ visible: true })
    .first();
  await expect(
    citizen.getByText("OpenStreetMap contributors").first(),
  ).toBeVisible();
  await citizen.locator(".leaflet-control-zoom-in").first().click();
  await hit(citizen, "Fit map to markers");
  await marker.click();
  await expect(
    citizen.getByRole("heading", { name: "Audit bridge notice" }),
  ).toBeVisible();
  await hit(citizen, "All incidents");
  await hit(citizen, "Closed");
  await expect(list).toHaveCount(0);
  await hit(citizen, "All");
  const stored = (await reports(citizen)).find(
    (item: { title: string }) => item.title === "Audit bridge notice",
  );
  expect(stored).toMatchObject({
    category: "flood",
    severity: "low",
    description: "Audit-only observation",
    lat: latitude,
    lng: longitude,
  });
  expect((await peer.request.get("/api/users")).status()).toBe(403);
  expect((await peer.request.get("/api/incidents/" + stored.id)).status()).toBe(
    404,
  );
  await nav(citizen, "Hospitals");
  await hit(citizen, "Dark mode");
  await citizen.reload();
  await expect(citizen).toHaveTitle("Hospitals · AapdaSetu");
  await expect(button(citizen, "Light mode")).toBeVisible();
  await citizen.close();
  await peer.close();
});

test("ancillary outage cannot hide a received SOS and unknown navigation has a recovery view", async ({
  browser,
}) => {
  const citizen = await account(browser, "audit-outage-citizen");
  await report(citizen, "Audit SOS during outage", true);
  const operator = await account(
    browser,
    "audit-outage-operator",
    "rescue",
    "block",
  );
  await operator.route("**/api/hospitals", (route) => route.abort());
  await operator.reload();
  await expect(record(operator, "Audit SOS during outage")).toBeVisible();
  await expect(operator.getByText(/hospitals:/i)).toBeVisible();
  await nav(operator, "Hospitals");
  await expect(operator.getByText("Records unavailable")).toBeVisible();
  await nav(operator, "Incidents");
  await operator.evaluate(() => {
    location.hash = "audit-unknown-route";
  });
  await expect(
    operator.getByRole("main").getByText(/not found/i),
  ).toBeVisible();
  await nav(operator, "Incidents");
  await expect(record(operator, "Audit SOS during outage")).toBeVisible();
  await report(citizen, "New SOS during outage", true);
  await hit(operator, "Refresh records");
  await expect(record(operator, "New SOS during outage")).toBeVisible();
  await expect(
    operator.getByText(/1 new SOS report awaiting review/),
  ).toBeVisible();
  await citizen.close();
  await operator.close();
});

test("large list, literal text, load and map response", async ({ browser }) => {
  const page = await account(browser, "audit-volume");
  const t = await page.evaluate(() =>
    performance.getEntriesByType("navigation")[0].toJSON(),
  );
  console.log(
    "Initial navigation ms",
    t.loadEventEnd,
    "DOM ready",
    t.domContentLoadedEventEnd,
  );
  const literal = "<b>O'Brien & Lake</b>";
  for (let i = 0; i < 51; i++) {
    const response = await page.request.post("/api/incidents", {
      headers,
      data: {
        title: i === 0 ? literal : "Volume " + i,
        client_id: crypto.randomUUID(),
        severity: "low",
        lat: 20.3 + i / 10000,
        lng: 85.82,
      },
    });
    expect(response.ok()).toBeTruthy();
  }
  await hit(page, "Refresh records");
  await expect(page.locator("button.list-item")).toHaveCount(50);
  await hit(page, "Show more reports (50 of 51)");
  await expect(page.locator("button.list-item")).toHaveCount(51);
  await expect(record(page, literal)).toBeVisible();
  await expect(record(page, literal).locator("b")).toHaveCount(0);
  const search = page.getByRole("searchbox");
  const started = Date.now();
  await search.fill("Lake");
  await expect(page.locator(".leaflet-marker-icon")).toHaveCount(1);
  console.log("Search to one map marker from 51 (ms)", Date.now() - started);
  await expect(page.locator(".leaflet-marker-icon")).toHaveAttribute(
    "title",
    new RegExp("Lake"),
  );
  const manifest = await page.request.get("/manifest.webmanifest");
  const info = await manifest.json();
  expect(info.display).toBe("standalone");
  for (const icon of info.icons)
    expect((await page.request.get(icon.src)).ok()).toBeTruthy();
  if (process.env.LIVE_PROVIDERS === "1") {
    await expect
      .poll(
        () =>
          page
            .locator("img.leaflet-tile")
            .evaluateAll(
              (imgs) =>
                imgs.filter((i) => (i as HTMLImageElement).naturalWidth > 0)
                  .length,
            ),
        { timeout: 18000 },
      )
      .toBeGreaterThan(0);
  }
  await page.close();
});

test("interrupted photo retry keeps one incident and one attachment", async ({
  browser,
}) => {
  const page = await account(browser, "audit-photo-retry", "citizen", "block");
  const upload = "**/api/incidents/*/image";
  const interrupted = page.waitForEvent(
    "requestfailed",
    (r) => r.method() === "POST" && r.url().endsWith("/image"),
  );
  await page.route(upload, (route) => route.abort("connectionreset"));
  await report(page, "Interrupted upload", true, true);
  await interrupted;
  await expect(page.getByText(/1 pending/)).toBeVisible();
  const first = await reports(page);
  expect(first).toHaveLength(1);
  expect(first[0].has_image).toBe(false);
  await page.unroute(upload);
  await hit(page, "Retry sync");
  await expect(page.getByText(/1 pending/)).toHaveCount(0);
  expect(await reports(page)).toMatchObject([
    { id: first[0].id, has_image: true },
  ]);
  await page.close();
});
test("Chromium installability of the public shell", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  const session = await page.context().newCDPSession(page);
  await expect
    .poll(
      async () =>
        (await session.send("Page.getInstallabilityErrors"))
          .installabilityErrors,
    )
    .toEqual([]);
  await page.close();
});

test("location consent, denied fallback, offline report and automatic status propagation", async ({
  browser,
}) => {
  const field = await account(browser, "audit-watch", "rescue");
  const citizen = await account(browser, "audit-location");
  const dialog = citizen.getByRole("dialog");
  await hit(citizen, "SOS");
  await hit(dialog, "Use my location");
  await expect(dialog.getByLabel("Latitude", { exact: true })).toHaveValue(
    "20.2961",
  );
  await expect(dialog.getByLabel("Longitude", { exact: true })).toHaveValue(
    "85.8245",
  );
  await citizen.keyboard.press("Escape");
  await citizen.context().clearPermissions();
  await citizen
    .context()
    .grantPermissions([], { origin: new URL(citizen.url()).origin });
  await citizen.reload();
  await hit(citizen, "SOS");
  await hit(dialog, "Use my location");
  await expect(dialog.getByText(/permission denied/i)).toBeVisible();
  await citizen.keyboard.press("Escape");
  await citizen.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await citizen.context().setOffline(true);
  await report(citizen, "Offline category report");
  await expect(citizen.getByText(/1 pending/)).toBeVisible();
  await citizen.reload({ waitUntil: "domcontentloaded" });
  await expect(citizen.getByText(/1 pending/)).toBeVisible();
  await citizen.context().setOffline(false);
  await expect(record(citizen, "Offline category report")).toBeVisible();
  const started = Date.now();
  await expect(record(field, "Offline category report")).toBeVisible({
    timeout: 36000,
  });
  console.log(
    "Automatic cross-session refresh after reporter receipt (ms)",
    Date.now() - started,
  );
  await record(field, "Offline category report").click();
  await hit(field, "Acknowledge");
  await expect(record(citizen, "Offline category report")).toContainText(
    "Acknowledged",
    { timeout: 36000 },
  );
  await field.close();
  await citizen.close();
});
