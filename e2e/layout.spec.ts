import { test, expect } from "@playwright/test";
import { account, button, errors, hit, nav, shot } from "./helpers";
test("responsive navigation, report forms, theme and keyboard", async ({
  browser,
}) => {
  const page = await account(browser, "layout", "admin");
  const dimensions = process.env.AUDIT_VIEWPORTS
    ? [
        [360, 800],
        [390, 844],
        [768, 1024],
        [1024, 768],
        [1366, 768],
        [1920, 1080],
      ]
    : [
        [1440, 940],
        [820, 1080],
        [390, 844],
      ];
  for (const [width, height] of dimensions) {
    await page.setViewportSize({ width, height });
    for (const section of [
      "Incidents",
      "Hospitals",
      "Rescue fleet",
      "Dispatch",
      "Routes",
      "Weather",
      "Image review",
      "Administration",
    ]) {
      await nav(page, section);
      await expect(page.getByRole("main")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);
      if (!process.env.AUDIT_VIEWPORTS || width === 390 || width === 1366)
        await shot(
          page,
          section.toLowerCase().replaceAll(" ", "-") + "-" + width,
        );
      if (section === "Incidents") {
        await hit(page, "SOS");
        const form = page.getByRole("dialog");
        await expect(form).toBeVisible();
        expect(
          await form.evaluate((el) => el.scrollWidth - el.clientWidth),
        ).toBeLessThanOrEqual(1);
        if (!process.env.AUDIT_VIEWPORTS || width === 390 || width === 1366)
          await shot(page, "sos-" + width);
        await page.keyboard.press("Escape");
        await expect(form).toBeHidden();
        await expect.soft(button(page, "SOS")).toBeFocused({ timeout: 1200 });
      }
    }
    if (await button(page, "Open menu").isVisible())
      await hit(page, "Open menu");
    await hit(page, "Dark mode");
    await expect(button(page, "Light mode")).toBeVisible();
    if (!process.env.AUDIT_VIEWPORTS || width === 390 || width === 1366)
      await shot(page, "dark-" + width);
    await hit(page, "Light mode");
    if (await button(page, "Close menu").isVisible())
      await hit(page, "Close menu");
  }
  expect(errors).toEqual([]);
  await page.close();
});
