import { test, expect } from "@playwright/test";
import path from "path";
import fs from "fs";

const shotDir = path.join("docs", "launch-qa", "screenshots");

test.beforeAll(() => {
  fs.mkdirSync(shotDir, { recursive: true });
});

test("homepage restores Text Behind showcase above sponsors", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible({ timeout: 30_000 });

  const textBehind = page.getByText("Typography that sits in true depth.");
  const removeBg = page.getByText("Transparent cutouts you can trust.");
  const sponsors = page.getByText("Sponsors keep Fayframe free");

  await expect(textBehind).toBeVisible();
  await expect(removeBg).toBeVisible();
  await expect(sponsors).toBeVisible();

  const tbBox = await textBehind.boundingBox();
  const rbBox = await removeBg.boundingBox();
  const spBox = await sponsors.boundingBox();
  expect(tbBox && rbBox && spBox).toBeTruthy();
  if (tbBox && rbBox && spBox) {
    expect(tbBox.y).toBeLessThan(rbBox.y);
    expect(rbBox.y).toBeLessThan(spBox.y);
  }

  await page.screenshot({
    path: path.join(shotDir, `homepage-${test.info().project.name}.png`),
    fullPage: true,
  });
});

test("advertise page has no sign-in gate and shows preview", async ({ page }) => {
  await page.goto("/advertise");
  await expect(
    page.getByText(/Sign in to apply for a sponsorship/i)
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Submit sponsorship request/i })
  ).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByText(/No payment is required to submit/i)
  ).toBeVisible();
  await expect(page.getByText(/Pick a frame/i).first()).toBeVisible();
  await expect(page.getByText(/On a computer/i).first()).toBeVisible();

  await page.screenshot({
    path: path.join(shotDir, `advertise-${test.info().project.name}.png`),
  });
});

test("tool CTAs remain on homepage", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('a[href="/studio"]').filter({ hasText: /Text Behind/i }).first()).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.locator('a[href="/remove-background"]').first()
  ).toBeVisible();
});
