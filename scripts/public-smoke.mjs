// Run from the repository root. The default probe only reads the public site.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chromium, expect } from "@playwright/test";

const site = "https://aapdasetu-six.vercel.app";
const mode = process.argv[2] ?? "probe";
assert(
  ["probe", "create", "verify"].includes(mode),
  "Expected probe, create or verify",
);
const password = process.env.AAPDA_SMOKE_PASSWORD;
const targetId = Number(process.env.AAPDA_SMOKE_INCIDENT_ID);
if (mode !== "probe")
  assert(
    password?.length >= 32,
    "Set a random synthetic account password in AAPDA_SMOKE_PASSWORD",
  );
if (mode === "verify")
  assert(
    Number.isSafeInteger(targetId) && targetId > 0,
    "Set AAPDA_SMOKE_INCIDENT_ID to the original receipt ID",
  );

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    baseURL: site,
    viewport: { width: 1440, height: 940 },
  });
  const browserErrors = [];
  page.on("pageerror", (error) => browserErrors.push(error.name));
  page.on("requestfailed", (request) =>
    console.log(
      "request failed",
      request.method(),
      new URL(request.url()).pathname,
    ),
  );
  page.on("console", (message) => {
    if (message.type() === "error")
      console.log(
        "browser console error at",
        new URL(message.location().url || site).pathname,
      );
  });
  const root = await page.goto("/", { waitUntil: "domcontentloaded" });
  const button = (name, scope = page) =>
    scope.getByRole("button", { name, exact: true });
  console.log(
    new Date().toISOString(),
    site,
    "root",
    root?.status(),
    "title",
    await page.title(),
  );
  assert.equal(root?.status(), 200);
  await expect(button("Sign in")).toBeVisible();
  const health = await page.request.get("/api/health");
  const anonymous = await page.request.get("/api/me");
  console.log("health", health.status(), "anonymous me", anonymous.status());
  assert.equal(health.status(), 200, "Public backend health failed");
  const payload = await health.json();
  assert.equal(payload.status, "ok");
  assert.equal(payload.database, "ok");
  assert.equal(payload.schema, 3);
  assert.equal(anonymous.status(), 401);

  if (mode !== "probe") {
    const marker = createHash("sha256")
      .update(password)
      .digest("hex")
      .slice(0, 20);
    const email = `azure-qa-${marker}@example.invalid`;
    const title = `SYNTHETIC QA — no response required — ${marker}`;
    async function authenticate(label, path) {
      await page.getByLabel("Email").fill(email);
      await page.locator("input[name=password]").fill(password);
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) => r.url() === site + path && r.request().method() === "POST",
        ),
        button(label).click(),
      ]);
      assert(response.ok(), `${path} returned ${response.status()}`);
      await expect(button("Report incident")).toBeVisible();
    }
    if (mode === "create") {
      await button("Create account").click();
      await authenticate("Create account", "/api/register");
      await button("Sign out").click();
      await expect(button("Sign in")).toBeVisible();
      assert.equal((await page.request.get("/api/me")).status(), 401);
    }
    await authenticate("Sign in", "/api/login");
    const cookie = (await page.context().cookies()).find(
      (c) => c.name === "__Host-aapda",
    );
    assert(
      cookie?.secure &&
        cookie.httpOnly &&
        cookie.sameSite === "Strict" &&
        cookie.path === "/" &&
        cookie.domain === new URL(site).hostname,
      "Production cookie attributes incorrect",
    );
    await page.reload();
    await expect(button("Report incident")).toBeVisible();
    const account = await (await page.request.get("/api/me")).json();
    assert.equal(account.email, email);
    assert.equal(account.role, "citizen");
    assert.equal((await page.request.get("/api/users")).status(), 403);

    let id = targetId;
    if (mode === "create") {
      await button("Report incident").click();
      const form = page.getByRole("dialog");
      await form.getByLabel("Title").fill(title);
      await form
        .getByLabel("Details")
        .fill("Azure persistence verification only. No assistance requested.");
      await form.getByLabel("Severity").selectOption("low");
      await form.getByLabel("Latitude", { exact: true }).fill("0");
      await form.getByLabel("Longitude", { exact: true }).fill("0");
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) =>
            r.url() === site + "/api/incidents" &&
            r.request().method() === "POST",
        ),
        button("Submit report", form).click(),
      ]);
      assert(response.ok(), `Submission returned ${response.status()}`);
      id = (await response.json()).id;
      assert(Number.isSafeInteger(id) && id > 0);
      console.log("synthetic incident receipt", id, "HTTP", response.status());
      console.log("QA marker", marker);
    }
    await expect(
      page.locator("button.list-item").filter({ hasText: title }),
    ).toBeVisible();
    const read = await page.request.get(`/api/incidents/${id}`);
    assert.equal(read.status(), 200);
    const incident = await read.json();
    assert.equal(incident.id, id);
    assert.equal(incident.title, title);
    assert.equal(incident.reporter_id, account.id);
    assert.equal(incident.sos, false);
    await button("Sign out").click();
    await expect(button("Sign in")).toBeVisible();
    assert.equal((await page.request.get("/api/me")).status(), 401);
    console.log(
      "verified synthetic incident",
      id,
      "and citizen account",
      account.id,
    );
  }
  assert.deepEqual(browserErrors, []);
} finally {
  await browser.close();
}
