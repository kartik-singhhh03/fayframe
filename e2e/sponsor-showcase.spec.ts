import { expect, test } from "@playwright/test";
import path from "node:path";

const widths = [375, 768, 1280, 1440];

test.describe("premium sponsor showcase", () => {
  for (const width of widths) {
    test(`renders showcase at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      const section = page.locator("#sponsors");
      await expect(section).toBeVisible({ timeout: 45_000 });
      await expect(
        page.getByRole("heading", { name: /Your product deserves to be seen/i })
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: /Get your brand featured/i })
      ).toBeVisible();
      await expect(page.locator(".ff-sponsor-showcase__grid")).toBeVisible();
      // SnapText house promo should remain when published in slot 03
      const snap = page.getByText("SnapText");
      if (await snap.count()) {
        await expect(snap.first()).toBeVisible();
      }
      await section.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: path.join(
          "docs",
          "launch-qa",
          "screenshots",
          `sponsor-showcase-${width}.png`
        ),
        fullPage: false,
      });
    });
  }

  test("empty slot links include frame query", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    const empty = page.locator('a[href^="/advertise?frame="]').first();
    await expect(empty).toBeVisible({ timeout: 45_000 });
    const href = await empty.getAttribute("href");
    expect(href).toMatch(/^\/advertise\?frame=\d+$/);
  });
});
