import {
  expect,
  type Page,
  type Locator,
  type Browser,
} from "@playwright/test";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";

export const headers = { "X-Aapda-Request": "1" };
export const password = "local-test-" + randomUUID();
export const button = (target: Page | Locator, name: string) =>
  target.getByRole("button", { name, exact: true });
export const hit = async (target: Page | Locator, name: string) =>
  button(target, name).click();
export const record = (page: Page, title: string) =>
  page.locator("button.list-item").filter({ hasText: title });
export const errors: string[] = [];
export function inspect(page: Page) {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (
      msg.type() === "error" &&
      !msg.text().includes("Failed to load resource")
    )
      errors.push(msg.text());
  });
  page.on("response", (r) => {
    if (r.url().includes("/api/") && r.status() >= 500)
      errors.push(r.status() + " " + new URL(r.url()).pathname);
  });
  page.on("dialog", (dialog) => dialog.accept());
}
export async function account(
  browser: Browser,
  name: string,
  role = "citizen",
  serviceWorkers: "allow" | "block" = "allow",
) {
  const context = await browser.newContext({
    // Only network fault injection tests require direct Playwright routing.
    // The offline reload and normal workflows use the installed worker.
    serviceWorkers,
    geolocation: { latitude: 20.2961, longitude: 85.8245 },
    permissions: ["geolocation"],
  });
  const page = await context.newPage();
  inspect(page);
  const email = name + "@example.org";
  const response = await page.request.post("/api/register", {
    data: { email, password },
    headers,
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  if (role !== "citizen") {
    const path = process.env.TEST_DATABASE!;
    if (dirname(path) !== resolve(".e2e"))
      throw Error("An isolated test database is required");
    execFileSync(
      process.env.TEST_PYTHON!,
      ["-m", "backend.manage", "promote", email, role],
      {
        env: {
          ...process.env,
          AAPDA_DB: path,
          AAPDA_ENV: "development",
          AAPDA_ORIGIN: "",
        },
      },
    );
    expect(
      (
        await page.request.post("/api/login", {
          data: { email, password },
          headers,
        })
      ).ok(),
    ).toBeTruthy();
  }
  await page.goto("/");
  await expect(button(page, "SOS")).toBeVisible();
  return page;
}
export async function nav(page: Page, name: string) {
  if (await button(page, "Open menu").isVisible()) await hit(page, "Open menu");
  await hit(page.getByRole("navigation"), name);
  await expect(page).toHaveTitle(name + " · AapdaSetu");
}
export async function position(target: Page | Locator) {
  await target.getByLabel("Latitude", { exact: true }).fill("20.2961");
  await target.getByLabel("Longitude", { exact: true }).fill("85.8245");
}
export async function report(
  page: Page,
  title: string,
  sos = false,
  photo = false,
  beds = false,
) {
  await hit(page, sos ? "SOS" : "Report incident");
  const form = page.getByRole("dialog");
  await form.getByLabel("Title").fill(title);
  await position(form);
  await form.getByLabel("Details").fill("Automated workflow check");
  if (photo)
    await form.getByLabel("Attach image").setInputFiles("public/icon-192.png");
  if (beds) await form.getByLabel("Hospital beds needed").check();
  await hit(form, sos ? "Send SOS" : "Submit report");
  await expect(form).toBeHidden();
}
export async function shot(page: Page, name: string) {
  if (process.env.CAPTURE) {
    await page.evaluate(() => document.fonts.ready);
    if (await page.locator(".leaflet-container").count()) {
      await page
        .waitForFunction(
          () => {
            const tiles = Array.from(
              document.querySelectorAll<HTMLImageElement>(".leaflet-tile"),
            );
            return (
              tiles.length &&
              tiles.every(
                (t) =>
                  t.complete &&
                  (!t.naturalWidth || getComputedStyle(t).opacity === "1"),
              )
            );
          },
          undefined,
          { timeout: 5000 },
        )
        .catch(() => undefined);
    }
    await page.screenshot({
      path: resolve(process.env.CAPTURE, name + ".png"),
      animations: "disabled",
    });
  }
}
export const reports = async (page: Page) =>
  (await page.request.get("/api/incidents")).json();
