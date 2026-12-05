import { expect, test } from "@playwright/test";

function visibleUpload(page: import("@playwright/test").Page) {
  return page.locator("button:visible", { hasText: /Upload photo/i }).first();
}

test.describe("Studio free upload gating", () => {
  test("Upload photo does not open Choose your plan modal", async ({
    page,
  }, testInfo) => {
    await page.goto("/studio");
    const upload = visibleUpload(page);
    await expect(upload).toBeVisible({ timeout: 45_000 });

    const isMobile = testInfo.project.name === "mobile-chrome";

    if (isMobile) {
      await upload.click();
      await expect(page.getByRole("dialog", { name: /Add a photo/i })).toBeVisible({
        timeout: 10_000,
      });
      await expect(page.getByText("Choose your plan")).toHaveCount(0);

      const [fileChooser] = await Promise.all([
        page.waitForEvent("filechooser", { timeout: 10_000 }),
        page.getByRole("button", { name: /Choose from gallery/i }).click(),
      ]);
      expect(fileChooser).toBeTruthy();
      await expect(page.getByText("Choose your plan")).toHaveCount(0);
      return;
    }

    const [fileChooser] = await Promise.all([
      page.waitForEvent("filechooser", { timeout: 10_000 }),
      upload.click(),
    ]);
    expect(fileChooser).toBeTruthy();
    await expect(page.getByText("Choose your plan")).toHaveCount(0);
  });

  test("free quota label never shows NaN", async ({ page }) => {
    await page.goto("/studio");
    await expect(visibleUpload(page)).toBeVisible({ timeout: 45_000 });

    const label = page.locator(
      '[data-testid="free-quota-label"]:visible, [data-testid="free-quota-label-mobile"]:visible'
    );
    await expect(label.first()).toBeVisible({ timeout: 15_000 });
    const text = await label.first().innerText();
    expect(text).not.toMatch(/NaN/i);
    expect(text).toMatch(
      /free download|Checking free download|Couldn’t load|Pro · unlimited/i
    );
  });

  test("mobile shows gallery and camera choices", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chrome", "mobile project only");
    await page.goto("/studio");
    await visibleUpload(page).click();
    await expect(page.getByRole("dialog", { name: /Add a photo/i })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Choose from gallery/i })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Take a photo/i })).toBeVisible();
    await page.getByRole("button", { name: /^Cancel$/i }).click();
    await expect(page.getByRole("dialog", { name: /Add a photo/i })).toHaveCount(0);
    await expect(page.getByText("Choose your plan")).toHaveCount(0);
  });
});
