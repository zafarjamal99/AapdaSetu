import { test, expect } from "@playwright/test";
import {
  account,
  button,
  errors,
  hit,
  nav,
  position,
  record,
  report,
  shot,
} from "./helpers";

test.afterEach(() => expect(errors.splice(0)).toEqual([]));
test("hospital verification, capacity, fleet position, allocation and mission lifecycle", async ({
  browser,
}) => {
  const citizen = await account(browser, "resident");
  await report(citizen, "Initial citizen observation");
  await report(citizen, "Medical transport", true, false, true);
  await expect(record(citizen, "Medical transport")).toBeVisible();
  const hospital = await account(browser, "care", "hospital");
  await nav(hospital, "Hospitals");
  await hit(hospital, "Add hospital");
  const modal = hospital.getByRole("dialog");
  await modal.getByLabel("Hospital name").fill("Training hospital");
  await modal.getByLabel("Total beds").fill("12");
  await modal.getByLabel("Available beds").fill("3");
  await position(modal);
  await hit(modal, "Save hospital");
  await expect(modal).toBeHidden();
  await hit(hospital, "Edit capacity");
  await modal.getByLabel("Available beds").fill("5");
  await hit(modal, "Save changes");
  await expect(modal).toBeHidden();
  expect(await (await citizen.request.get("/api/hospitals")).json()).toEqual(
    [],
  );
  const admin = await account(browser, "coordinator", "admin");
  await nav(admin, "Hospitals");
  await hit(admin, "Verify hospital");
  await expect(button(admin, "Revoke verification")).toBeVisible();
  expect(
    await (await citizen.request.get("/api/hospitals")).json(),
  ).toMatchObject([{ verified: true, available_beds: 5 }]);
  await expect(admin.getByText(/7 occupied or unavailable/)).toBeVisible();
  await expect(
    admin.locator('.leaflet-marker-icon[title="Training hospital"]'),
  ).toBeAttached();
  await shot(admin, "hospital-review");
  await nav(citizen, "Hospitals");
  await hit(citizen, "Nearby");
  await position(citizen.getByRole("dialog"));
  await hit(citizen, "Find hospitals");
  await expect(
    citizen.getByText("Training hospital", { exact: true }),
  ).toBeVisible();
  await hit(citizen, "Clear search");
  await nav(citizen, "Incidents");
  const rescue = await account(browser, "field", "rescue");
  await nav(rescue, "Rescue fleet");
  await hit(rescue, "Add vehicle");
  const vehicle = rescue.getByRole("dialog");
  await vehicle.getByLabel("Vehicle name").fill("Training van");
  await vehicle.getByLabel("Capacity").fill("4");
  await hit(vehicle, "Save vehicle");
  await expect(vehicle).toBeHidden();
  await rescue.context().setGeolocation({ latitude: 20.31, longitude: 85.84 });
  await hit(rescue, "Share location");
  await expect(rescue.getByText(/Position updated once/)).toBeVisible();
  await hit(rescue, "Mark available");
  await expect(button(rescue, "Mark unavailable")).toBeVisible();
  await expect(
    rescue.locator('.leaflet-marker-icon[title="Training van"]'),
  ).toBeAttached();
  await shot(rescue, "vehicle");
  await hit(admin, "Refresh records");
  await nav(admin, "Incidents");
  await record(admin, "Medical transport").click();
  await hit(admin, "Acknowledge");
  await hit(admin, "Open dispatch");
  await hit(citizen, "Refresh records");
  await expect(record(citizen, "Medical transport")).toContainText(
    "Acknowledged",
  );
  await expect(admin.getByText(/nearest eligible vehicle/i)).toBeVisible();
  await shot(admin, "allocation");
  await hit(
    admin.getByRole("article").filter({ hasText: "Medical transport" }),
    "Assign",
  );
  const assignment = admin.getByRole("dialog");
  await expect(assignment.locator("select[name=vehicle]")).not.toHaveValue("");
  await expect(assignment.locator("select[name=center]")).not.toHaveValue("");
  await hit(assignment, "Confirm assignment");
  await expect(assignment).toBeHidden();
  const beds = async () =>
    (await (await hospital.request.get("/api/hospitals")).json())[0]
      .reserved_beds;
  expect(await beds()).toBe(1);
  await hit(rescue, "Refresh records");
  await nav(rescue, "Incidents");
  await expect(record(rescue, "Medical transport")).toContainText("Assigned");
  await record(rescue, "Medical transport").click();
  if (process.env.LIVE_PROVIDERS === "1") {
    await hit(rescue, "Plan route");
    await expect(rescue.getByLabel("Start Latitude")).toHaveValue("20.31");
    await hit(rescue, "Calculate routes");
    await expect(rescue.locator(".route-choice").first()).toBeVisible({
      timeout: 35000,
    });
    await shot(rescue, "mission-route");
    await nav(rescue, "Incidents");
    await record(rescue, "Medical transport").click();
  }
  await hit(rescue, "Start mission");
  await hit(rescue, "Resolve");
  await expect.poll(beds).toBe(0);
  await hit(citizen, "Refresh records");
  await hit(citizen, "Closed");
  await expect(record(citizen, "Medical transport")).toContainText("Resolved");
  await record(citizen, "Medical transport").click();
  await expect(citizen.locator("ol.history li")).toHaveCount(5);
  await shot(citizen, "resolution");
  await nav(admin, "Routes");
  await admin.getByRole("button", { name: /Notices/ }).click();
  await hit(admin, "Add road notice");
  const notice = admin.getByRole("dialog");
  await notice.locator("select").selectOption("closure");
  await notice.locator("input[name=radius]").fill("100");
  await notice.getByLabel("Description").fill("Training closure");
  await position(notice);
  await hit(notice, "Publish notice");
  await expect(button(admin, "Clear notice")).toBeVisible();
  await shot(admin, "closure");
  await hit(admin, "Clear notice");
  await expect(button(admin, "Clear notice")).toHaveCount(0);
  await nav(admin, "Administration");
  const row = admin
    .locator("form")
    .filter({
      has: admin.getByLabel("Role for resident@example.org", { exact: true }),
    });
  await row.getByLabel("Role for resident@example.org").selectOption("rescue");
  await hit(row, "Update role");
  await expect(admin.getByText(/Access updated/)).toBeVisible();
  expect((await citizen.request.get("/api/me")).status()).toBe(401);
  for (const page of [citizen, hospital, rescue, admin]) await page.close();
});
