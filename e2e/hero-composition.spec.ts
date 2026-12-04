import { test, expect } from "@playwright/test";
import path from "path";
import fs from "fs";

const shotDir = path.join("docs", "launch-qa", "screenshots");

test.beforeAll(() => {
  fs.mkdirSync(shotDir, { recursive: true });
});

test("hero shows layered TEXT BEHIND IMAGE behind cutout", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("h1")).toContainText(/Create stunning images/i, {
    timeout: 30_000,
  });
  await expect(page.locator(".ff-hero-display-type")).toBeVisible();
  await expect(page.locator(".ff-hero-display-type")).toContainText(
    /Create stunning/i
  );
  await expect(page.getByText(/asset note|No browser ML/i)).toHaveCount(0);
  await expect(page.locator(".ff-hero-subject-img")).toBeVisible();

  const typeZ = await page.locator(".ff-hero-display-type").evaluate((el) =>
    window.getComputedStyle(el).zIndex
  );
  const subjectZ = await page.locator(".ff-hero-subject").evaluate((el) =>
    window.getComputedStyle(el).zIndex
  );
  expect(Number(subjectZ)).toBeGreaterThan(Number(typeZ));

  await expect(page.locator('a[href="/studio"]').first()).toBeVisible();
  await expect(page.locator('a[href="/remove-background"]').first()).toBeVisible();

  await page.screenshot({
    path: path.join(shotDir, "hero-desktop-1440.png"),
    fullPage: false,
  });
});

test("hero remains usable on phone widths", async ({ page }) => {
  for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(".ff-hero-visual")).toBeVisible();
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
    });
    expect(overflow).toBeFalsy();
    await page.screenshot({
      path: path.join(shotDir, `hero-mobile-${width}.png`),
    });
  }
});
