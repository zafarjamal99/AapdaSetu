import { test, expect } from "@playwright/test";
import {
  account,
  headers,
  button,
  errors,
  hit,
  nav,
  position,
  record,
  report,
  reports,
  shot,
} from "./helpers";

// Separate isolated run. These cases add multiple role accounts and a live provider round-trip.
if (process.env.EXTENDED_AUDIT === "1") {
  test.afterEach(() => expect(errors.splice(0)).toEqual([]));
  test("keyboard focus, incident editing, withdrawal, validation and resource history", async ({
    browser,
  }) => {
    const page = await account(browser, "extended");
    await page.keyboard.press("Tab");
    const focus = page.locator(":focus-visible").first();
    await expect(focus).toBeVisible();
    await expect(focus).toHaveCSS("outline-style", "solid");
    await expect(focus).toHaveCSS("outline-width", "3px");
    await shot(page, "keyboard");
    await report(page, "Minor obstruction");
    await record(page, "Minor obstruction").click();
    const form = page.getByRole("dialog");
    await hit(page, "Edit incident");
    await form.getByLabel("Title").fill("");
    await hit(form, "Save changes");
    await expect(form).toBeVisible();
    await form.getByLabel("Title").fill("Edited obstruction");
    await form.getByLabel("Category").selectOption("storm");
    await hit(form, "Save changes");
    await expect(
      page.getByRole("heading", { name: "Edited obstruction" }),
    ).toBeVisible();
    await page.locator("input[type=file]").setInputFiles("public/icon-192.png");
    await hit(page, "Attach image");
    await expect(page.getByAltText("Incident attachment")).toBeVisible();
    await hit(page, "Withdraw");
    await hit(page, "Closed");
    await expect(record(page, "Edited obstruction")).toContainText("Withdrawn");
    expect(await reports(page)).toMatchObject([
      {
        title: "Edited obstruction",
        status: "withdrawn",
        category: "storm",
        has_image: true,
      },
    ]);
    const care = await account(browser, "extended-care", "hospital");
    await nav(care, "Hospitals");
    await hit(care, "Add hospital");
    const facility = care.getByRole("dialog");
    await facility.getByLabel("Hospital name").fill("Capacity check");
    await facility.getByLabel("Total beds").fill("8");
    await facility.getByLabel("Available beds").fill("9");
    await position(facility);
    await hit(facility, "Save hospital");
    await expect(facility.getByText(/cannot exceed/)).toBeVisible();
    await facility.getByLabel("Available beds").fill("4");
    await hit(facility, "Save hospital");
    await hit(care, "Edit capacity");
    await facility.getByLabel("Other resources").fill("Ward C");
    await hit(facility, "Save changes");
    await hit(care, "Update history");
    await expect(care.locator("ol.history li")).toHaveCount(2);
    await hit(care, "Hide history");
    const admin = await account(browser, "extended-admin", "admin");
    await nav(admin, "Hospitals");
    await hit(admin, "Verify hospital");
    await expect(button(admin, "Revoke verification")).toBeVisible();
    expect(
      await (await page.request.get("/api/hospitals")).json(),
    ).toMatchObject([{ resources: "Ward C", available_beds: 4 }]);
    await hit(admin, "Revoke verification");
    await expect(button(admin, "Verify hospital")).toBeVisible();
    expect(await (await page.request.get("/api/hospitals")).json()).toEqual([]);
    const driver = await account(browser, "extended-driver", "rescue");
    await nav(driver, "Rescue fleet");
    await hit(driver, "Add vehicle");
    const vehicle = driver.getByRole("dialog");
    await vehicle.getByLabel("Vehicle name").fill("Training team");
    await vehicle.getByLabel("Capacity").fill("0");
    await hit(vehicle, "Save vehicle");
    await expect(vehicle).toBeVisible();
    await vehicle.getByLabel("Capacity").fill("2");
    await hit(vehicle, "Save vehicle");
    await hit(driver, "Edit vehicle");
    await vehicle.getByLabel("Capacity").fill("6");
    await hit(vehicle, "Save changes");
    await expect(vehicle).toBeHidden();
    await hit(driver, "Share location");
    await expect(driver.getByText(/Position updated once/)).toBeVisible();
    await hit(driver, "Mark available");
    await hit(driver, "Mark unavailable");
    await expect(button(driver, "Mark available")).toBeVisible();
    expect(
      await (await driver.request.get("/api/vehicles")).json(),
    ).toMatchObject([{ capacity: 6, status: "unavailable" }]);
    for (const who of [page, care, admin, driver]) await who.close();
  });
  if (process.env.LIVE_PROVIDERS === "1")
    test("narrow live tables and route recalculation", async ({ browser }) => {
      const page = await account(browser, "small-weather");
      await page.setViewportSize({ width: 360, height: 800 });
      await nav(page, "Weather");
      await hit(page, "Get weather");
      await expect(page.getByLabel("Latitude", { exact: true })).toHaveValue(
        "",
      );
      await position(page);
      await hit(page, "Get weather");
      await expect(page.getByRole("table")).toHaveCount(2, { timeout: 35000 });
      for (const width of [360, 390, 768]) {
        await page.setViewportSize({ width, height: 800 });
        const widths = await page.locator("table").evaluateAll((tables) =>
          tables.map((t) => ({
            table: t.scrollWidth,
            parent: t.parentElement!.clientWidth,
          })),
        );
        console.log("Table widths", width, widths);
        for (const item of widths)
          expect(item.table).toBeLessThanOrEqual(item.parent + 1);
        await expect
          .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
          .toBeLessThanOrEqual(width);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("table").last().scrollIntoViewIfNeeded();
      await shot(page, "narrow-forecast");
      await hit(page, "Plan route to selected point");
      await hit(page, "Calculate routes");
      await expect(page.locator(".route-choice")).toHaveCount(0);
      await page.getByLabel("Start Latitude").fill("20.31");
      await page.getByLabel("Start Longitude").fill("85.84");
      const read = async (label: string) => {
        const request = page.waitForResponse("**/api/routes", {
          timeout: 35000,
        });
        await hit(page, label);
        const r = await request;
        expect(r.ok(), await r.text()).toBeTruthy();
        const x = await r.json();
        console.log(
          label,
          x.routes.map((a: { distance_m: number }) => a.distance_m),
        );
        await expect(page.locator(".route-choice").first()).toBeVisible();
        return x;
      };
      const a = await read("Calculate routes");
      await page.locator(".route-choice").last().click();
      const b = await read("Recalculate routes");
      expect(b.fetched_at).not.toBe(a.fetched_at);
      await page.getByLabel("Start Longitude").fill("85.85");
      const c = await read("Calculate routes");
      expect(c.routes[0].distance_m).not.toBe(b.routes[0].distance_m);
      await page.close();
    });
  test("unattended hospital and fleet dashboard updates", async ({
    browser,
  }) => {
    const hospital = await account(browser, "watch-hospital", "hospital");
    const rescue = await account(browser, "watch-vehicle", "rescue");
    const create = await hospital.request.post("/api/hospitals", {
      headers,
      data: {
        name: "Observation ward",
        lat: 20.3,
        lng: 85.82,
        total_beds: 9,
        available_beds: 3,
      },
    });
    expect(create.status()).toBe(201);
    const facility = await create.json();
    const add = await rescue.request.post("/api/vehicles", {
      headers,
      data: { name: "Observer van", capacity: 4 },
    });
    expect(add.status()).toBe(201);
    const vehicle = await add.json();
    const ward = await account(browser, "ward-watch", "admin");
    const fleet = await account(browser, "fleet-watch", "admin");
    await nav(ward, "Hospitals");
    await nav(fleet, "Rescue fleet");
    await expect(ward.getByText("3 free", { exact: true })).toBeVisible();
    await expect(
      fleet.getByText("No location shared yet").first(),
    ).toBeVisible();
    const start = Date.now();
    expect(
      (
        await hospital.request.patch("/api/hospitals/" + facility.id, {
          headers,
          data: { available_beds: 7 },
        })
      ).ok(),
    ).toBeTruthy();
    expect(
      (
        await rescue.request.post("/api/vehicles/" + vehicle.id + "/location", {
          headers,
          data: { lat: 20.31, lng: 85.84 },
        })
      ).ok(),
    ).toBeTruthy();
    await Promise.all([
      expect(ward.getByText("7 free", { exact: true })).toBeVisible({
        timeout: 38000,
      }),
      expect(
        fleet.getByText("20.31000, 85.84000", { exact: true }),
      ).toBeVisible({ timeout: 38000 }),
    ]);
    console.log(
      "Hospital and fleet refresh observed without navigation after ms",
      Date.now() - start,
    );
    for (const who of [hospital, rescue, ward, fleet]) await who.close();
  });

  test("conditional recovery and reasoned assignment release", async ({
    browser,
  }) => {
    const citizen = await account(browser, "conditional-resident");
    await hit(citizen, "Report incident");
    const reportForm = citizen.getByRole("dialog");
    await reportForm.getByLabel("Title").fill("Recover rejected attachment");
    await position(reportForm);
    await reportForm
      .getByLabel("Attach image")
      .setInputFiles({
        name: "rejected.png",
        mimeType: "image/png",
        buffer: Buffer.from("invalid PNG"),
      });
    const rejected = citizen.waitForResponse(
      (r) => r.url().endsWith("/image") && r.request().method() === "POST",
    );
    await hit(reportForm, "Submit report");
    expect((await rejected).status()).toBe(415);
    await expect(citizen.getByText(/Photo rejected/)).toBeVisible();
    await hit(citizen, "Discard failed items");
    await expect(citizen.getByText(/1 pending/)).toHaveCount(0);
    expect(await reports(citizen)).toMatchObject([
      { status: "reported", has_image: false },
    ]);
    const rescue = await account(browser, "conditional-driver", "rescue");
    const created = await rescue.request.post("/api/vehicles", {
      headers,
      data: { name: "Release unit", capacity: 2 },
    });
    expect(created.status()).toBe(201);
    const path = "/api/vehicles/" + (await created.json()).id;
    expect(
      (
        await rescue.request.post(path + "/location", {
          headers,
          data: { lat: 20.31, lng: 85.84 },
        })
      ).ok(),
    ).toBeTruthy();
    expect(
      (
        await rescue.request.patch(path, {
          headers,
          data: { status: "available" },
        })
      ).ok(),
    ).toBeTruthy();
    const admin = await account(browser, "conditional-admin", "admin");
    const name = "Recover rejected attachment";
    await record(admin, name).click();
    await hit(admin, "Acknowledge");
    await hit(admin, "Open dispatch");
    const card = admin.getByRole("article").filter({ hasText: name });
    await hit(card, "Locate");
    await hit(card, "Assign");
    const form = admin.getByRole("dialog");
    const selector = form.locator("select[name=vehicle]");
    const choice = await selector.inputValue();
    expect(choice).not.toBe("");
    await selector.selectOption("");
    await hit(form, "Confirm assignment");
    await expect(form).toBeVisible();
    await selector.selectOption(choice);
    await form.getByLabel("Assignment note").fill("Operator confirmed");
    await hit(form, "Confirm assignment");
    await expect(form).toBeHidden();
    await nav(admin, "Incidents");
    await record(admin, name).click();
    await expect(button(admin, "Release assignment")).toBeDisabled();
    await admin
      .getByLabel("Update note (optional)")
      .fill("Unit recalled to base");
    await hit(admin, "Release assignment");
    await expect(button(admin, "Open dispatch")).toBeVisible();
    expect(await reports(citizen)).toMatchObject([
      { status: "acknowledged", vehicle_id: null },
    ]);
    await hit(admin, "Resolve");
    await expect
      .poll(async () => (await reports(citizen))[0].status)
      .toBe("resolved");
    const history = await (
      await citizen.request.get(
        "/api/incidents/" + (await reports(citizen))[0].id + "/history",
      )
    ).json();
    expect(
      history.some(
        (entry: { action: string }) => entry.action === "assignment_released",
      ),
    ).toBeTruthy();
    for (const page of [admin, citizen, rescue]) await page.close();
  });
}
