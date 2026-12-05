import { test, expect } from "@playwright/test";
import path from "path";
import fs from "fs";

const shotDir = path.join("docs", "launch-qa", "screenshots");

test.beforeAll(() => {
  fs.mkdirSync(shotDir, { recursive: true });
});

test.describe("demo portfolio gallery", () => {
  test("renders masonry compositions and expands without download", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const section = page.locator(".ff-pg-section");
    await expect(section).toBeVisible({ timeout: 30_000 });
    await expect(
      page.getByRole("heading", { name: /Explore what's possible/i })
    ).toBeVisible();

    const cards = page.locator(".ff-pg-card");
    await expect(cards).toHaveCount(11);

    // No download anchors inside the gallery
    await expect(section.locator("a[download]")).toHaveCount(0);

    const first = cards.first();
    await first.scrollIntoViewIfNeeded();
    await first.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(".ff-pg-dialog-title")).not.toBeEmpty();
    await expect(dialog.locator("a[download]")).toHaveCount(0);
    await expect(dialog.locator('a[href*="/demos/"]')).toHaveCount(0);
    const dialogImg = dialog.locator(".ff-pg-dialog-img");
    await expect
      .poll(async () =>
        dialogImg.evaluate((el: HTMLImageElement) => el.naturalWidth)
      )
      .toBeGreaterThan(0);

    await page.screenshot({
      path: path.join(shotDir, "demo-gallery-expanded-desktop.png"),
      fullPage: false,
    });

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(first).toBeFocused();

    await first.click();
    await expect(dialog).toBeVisible();
    await page.locator(".ff-pg-backdrop").click({ position: { x: 8, y: 8 } });
    await expect(dialog).toHaveCount(0);

    await page.locator(".ff-pg-section").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(shotDir, "demo-gallery-desktop-1440.png"),
      fullPage: false,
    });
  });

  test("true-depth artwork stays fully visible (no cover crop)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const frame = page.locator(".ff-product-frame-natural").first();
    await expect(frame).toBeVisible({ timeout: 30_000 });
    await frame.scrollIntoViewIfNeeded();
    const img = frame.locator("img").first();
    await expect(img).toBeVisible();
    await expect
      .poll(async () =>
        img.evaluate((el: HTMLImageElement) => el.naturalWidth)
      )
      .toBeGreaterThan(0);

    const metrics = await img.evaluate((el: HTMLImageElement) => {
      const cs = window.getComputedStyle(el);
      return {
        objectFit: cs.objectFit,
        naturalWidth: el.naturalWidth,
        naturalHeight: el.naturalHeight,
        clientWidth: el.clientWidth,
        clientHeight: el.clientHeight,
      };
    });

    expect(metrics.objectFit).toBe("contain");
    expect(metrics.naturalHeight).toBeGreaterThan(0);
    // Rendered box should preserve portrait orientation of the source
    expect(metrics.clientHeight).toBeGreaterThan(metrics.clientWidth * 0.9);

    await page.screenshot({
      path: path.join(shotDir, "true-depth-desktop-uncropped.png"),
      fullPage: false,
    });
  });

  test("gallery reflows on phone widths without overflow", async ({ page }) => {
    for (const width of [390, 360, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      const section = page.locator(".ff-pg-section");
      await expect(section).toBeVisible({ timeout: 30_000 });
      await expect(page.locator(".ff-pg-card")).toHaveCount(11);

      const overflow = await page.evaluate(() => {
        return (
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth + 2
        );
      });
      expect(overflow).toBeFalsy();

      await section.scrollIntoViewIfNeeded();
      await page.locator(".ff-pg-card").nth(1).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.getByRole("button", { name: /Close composition/i }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await page.screenshot({
        path: path.join(shotDir, `demo-gallery-mobile-${width}.png`),
      });
    }
  });

  test("see it in action section is removed from homepage", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Explore what's possible/i })
    ).toBeVisible({ timeout: 30_000 });
    await expect(
      page.getByRole("heading", { name: /See it in action/i })
    ).toHaveCount(0);
    await expect(page.locator(".ff-tb-showcase-wrap")).toHaveCount(0);
  });
});
