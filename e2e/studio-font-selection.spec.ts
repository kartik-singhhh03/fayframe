import { expect, test } from "@playwright/test";

const FREE = [
  "Inter",
  "Playfair Display",
  "Dancing Script",
  "Oswald",
  "Merriweather",
  "Pacifico",
] as const;

async function openFontPicker(page: import("@playwright/test").Page) {
  const textTab = page.getByRole("tab", { name: /^Text$/i }).first();
  await expect(textTab).toBeVisible({ timeout: 30_000 });
  await textTab.click();

  const add = page.getByRole("button", { name: /Add text layer/i });
  if (await add.isVisible().catch(() => false)) {
    // Ensure at least one layer exists for the accordion/font picker.
    const triggerVisible = await page
      .getByTestId("font-family-trigger")
      .isVisible()
      .catch(() => false);
    if (!triggerVisible) {
      await add.click();
    }
  }

  // Expand accordion item if collapsed.
  const trigger = page.getByTestId("font-family-trigger");
  if (!(await trigger.isVisible().catch(() => false))) {
    await page.locator('[data-radix-collection-item], button[data-state]').filter({ hasText: /STAND OUT|.+/ }).first().click({ timeout: 5_000 }).catch(() => {});
    const acc = page.getByRole("button", { name: /STAND OUT|Text/i }).first();
    if (await acc.isVisible().catch(() => false)) await acc.click();
  }

  // Mobile font control chip
  const fontChip = page.getByRole("button", { name: /^Font$/i }).first();
  if (
    !(await trigger.isVisible().catch(() => false)) &&
    (await fontChip.isVisible().catch(() => false))
  ) {
    await fontChip.click();
  }

  await expect(trigger).toBeVisible({ timeout: 20_000 });
  return trigger;
}

test.describe("studio font selection", () => {
  test("free fonts load via picker and update current font", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.goto("/studio");

    const trigger = await openFontPicker(page);
    const widths: number[] = [];

    for (const font of FREE) {
      await trigger.click();
      await page.getByTestId(`font-option-${font}`).click();
      await expect(trigger).toHaveAttribute("data-current-font", font, {
        timeout: 20_000,
      });

      await page.waitForFunction(
        (family) =>
          Array.from(document.fonts).some(
            (f) =>
              f.family.replace(/["']/g, "").toLowerCase() ===
                family.toLowerCase() && f.status === "loaded"
          ),
        font,
        { timeout: 30_000 }
      );

      const familyCss = await trigger.evaluate(
        (el) => getComputedStyle(el).fontFamily
      );
      expect(familyCss.toLowerCase()).toContain(
        font.toLowerCase().split(" ")[0]
      );

      widths.push(
        await page.evaluate((family) => {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d")!;
          const quoted = /\s/.test(family) ? `"${family}"` : family;
          ctx.font = `700 72px ${quoted}`;
          return ctx.measureText("STAND OUT").width;
        }, font)
      );
    }

    // Premium remains locked for free users
    await trigger.click();
    const locked = page.getByTestId("font-option-ABeeZee");
    await expect(locked).toBeVisible();
    await locked.click();
    // Should not apply locked font
    await expect(trigger).not.toHaveAttribute("data-current-font", "ABeeZee");

    const rounded = new Set(widths.map((w) => Math.round(w)));
    expect(rounded.size).toBeGreaterThan(1);
  });
});
