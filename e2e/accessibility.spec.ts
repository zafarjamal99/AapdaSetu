import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";
import { account, hit, nav } from "./helpers";

test("WCAG A/AA automated checks across the workspace", async ({ browser }) => {
  const page = await account(browser, "accessibility", "admin");
  const issues: string[] = [];
  async function scan(section: string) {
    await page.evaluate(() => document.fonts.ready);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    for (const issue of result.violations)
      issues.push(
        section +
          " " +
          issue.id +
          " " +
          issue.nodes
            .map((n) => n.target.join(" "))
            .slice(0, 6)
            .join(" / ") +
          " " +
          issue.nodes[0].failureSummary,
      );
  }
  for (const name of [
    "Incidents",
    "Hospitals",
    "Rescue fleet",
    "Dispatch",
    "Routes",
    "Weather",
    "Image review",
    "Administration",
  ]) {
    await nav(page, name);
    await scan(name);
  }
  await hit(page, "Report incident");
  await scan("Report");
  await page.keyboard.press("Escape");
  await hit(page, "Dark mode");
  await nav(page, "Incidents");
  await scan("Dark");
  await hit(page, "Sign out");
  await expect(page.getByLabel("Email")).toBeVisible();
  await scan("Sign in");
  expect(issues).toEqual([]);
  await page.close();
});
