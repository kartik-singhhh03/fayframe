import { test, expect } from "@playwright/test";

async function seedConsent(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "ff_consent_v1",
      JSON.stringify({
        decided: true,
        analytics: false,
        advertising: false,
        updatedAt: Date.now(),
      })
    );
  });
}

async function dismissConsentIfPresent(page: import("@playwright/test").Page) {
  const accept = page.getByRole("button", { name: /accept all/i });
  if (await accept.isVisible({ timeout: 1500 }).catch(() => false)) {
    await accept.click();
  }
}

const VIEWPORTS = [
  { width: 320, height: 667 },
  { width: 360, height: 740 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 430, height: 932 },
] as const;

for (const vp of VIEWPORTS) {
  test(`remove-bg mobile header does not overlap @ ${vp.width}px`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize(vp);
    await seedConsent(page);
    await page.goto("/remove-background");
    await dismissConsentIfPresent(page);

    // Bundled sample with cutoutSrc opens the editor without model inference.
    const sampleCard = page.getByRole("button", { name: /portrait/i }).first();
    await expect(sampleCard).toBeVisible({ timeout: 15000 });
    await sampleCard.scrollIntoViewIfNeeded();
    await sampleCard.click();

    const dialog = page.getByRole("dialog", {
      name: /remove background editor/i,
    });
    await expect(dialog).toBeVisible({ timeout: 30000 });

    const header = dialog.locator("header").first();
    await expect(header).toBeVisible();

    // Prefer the mobile row (desktop row is display:none below md).
    const mobileRow = header.locator(".md\\:hidden");
    const logo = mobileRow.locator("a.ff-brand");
    const newImage = mobileRow.getByRole("button", { name: /new image/i });
    const nav = header.getByRole("navigation", { name: /fayframe tools/i });

    await expect(logo).toBeVisible();
    await expect(newImage).toBeVisible();
    await expect(nav).toBeVisible();

    const logoBox = await logo.boundingBox();
    const newBox = await newImage.boundingBox();
    const navBox = await nav.boundingBox();
    expect(logoBox).toBeTruthy();
    expect(newBox).toBeTruthy();
    expect(navBox).toBeTruthy();

    // Horizontal: logo left of New image, no overlap
    expect(logoBox!.x + logoBox!.width).toBeLessThanOrEqual(newBox!.x + 1);
    // Vertical: nav sits below the logo/new-image row
    expect(navBox!.y).toBeGreaterThanOrEqual(logoBox!.y + logoBox!.height - 2);

    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth
    );
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth
    );
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);

    const fontSize = await nav.locator("a").first().evaluate((el) => {
      return parseFloat(getComputedStyle(el).fontSize);
    });
    expect(fontSize).toBeGreaterThanOrEqual(11);
  });
}

test("studio mobile header includes tool switcher without overflow @ 375px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await seedConsent(page);
  await page.goto("/studio");
  await dismissConsentIfPresent(page);

  const header = page.locator("header.ff-mobile-header");
  await expect(header).toBeVisible();
  const nav = header.getByRole("navigation", { name: /fayframe tools/i });
  await expect(nav).toBeVisible();

  const scrollWidth = await page.evaluate(
    () => document.documentElement.scrollWidth
  );
  const clientWidth = await page.evaluate(
    () => document.documentElement.clientWidth
  );
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
});
