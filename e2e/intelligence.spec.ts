import { test, expect } from "@playwright/test";
import { account, errors, hit, nav, position, shot } from "./helpers";

test.afterEach(() => expect(errors.splice(0)).toEqual([]));
test("local CPU inference and image result clearing", async ({ browser }) => {
  const page = await account(browser, "photo");
  await nav(page, "Image review");
  await page
    .locator("input[type=file]")
    .setInputFiles(process.env.PROBE_IMAGE || "public/icon-192.png");
  const result = page.waitForResponse("**/api/vision");
  await hit(page, "Run detection");
  const reply = await result;
  expect(reply.ok()).toBeTruthy();
  const data = await reply.json();
  expect(data.inference_ms).toBeGreaterThan(0);
  expect(data.model).toMatch(/YOLOX/i);
  await expect(page.getByText(data.model)).toBeVisible();
  if (process.env.PROBE_IMAGE)
    expect(data.detections.length).toBeGreaterThan(0);
  await shot(page, "detection");
  await hit(page, "Clear result");
  await expect(page.getByText("Image preview")).toBeVisible();
  await page.close();
});

// Public services are exercised only on an explicit local run. CI has deterministic provider tests.
if (process.env.LIVE_PROVIDERS === "1")
  test("live road alternatives, weather, river context and offline saved reading", async ({
    browser,
  }) => {
    const page = await account(browser, "weather");
    await nav(page, "Routes");
    const fields = {
      "Start Latitude": "20.30",
      "Start Longitude": "85.82",
      "End Latitude": "20.31",
      "End Longitude": "85.84",
    };
    for (const [label, value] of Object.entries(fields))
      await page.getByLabel(label).fill(value);
    const routeResponse = page.waitForResponse("**/api/routes");
    await hit(page, "Calculate routes");
    const response = await routeResponse;
    expect(response.ok(), await response.text()).toBeTruthy();
    const routes = await response.json();
    expect(routes.routes[0].distance_m).toBeGreaterThan(0);
    await expect(page.locator(".route-choice").first()).toBeVisible();
    await expect(
      page.locator("path.leaflet-interactive").first(),
    ).toBeAttached();
    await shot(page, "road-routes");
    await nav(page, "Weather");
    await position(page);
    const weather = page.waitForResponse("**/api/weather?*");
    await hit(page, "Get weather");
    const conditions = await weather;
    expect(conditions.ok(), await conditions.text()).toBeTruthy();
    const result = await conditions.json();
    expect(result.forecast.length).toBeGreaterThan(0);
    expect(result.flood.daily.length).toBeGreaterThan(0);
    await expect(page.getByText("Model estimates")).toBeVisible();
    await shot(page, "forecast");
    await hit(page, "Save weather and coordinates offline");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.context().setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByText("Saved copy", { exact: true })).toBeVisible();
    await page.context().setOffline(false);
    await hit(page, "Remove saved copy");
    await expect(page.getByText("Saved copy", { exact: true })).toHaveCount(0);
    await page.close();
  });
