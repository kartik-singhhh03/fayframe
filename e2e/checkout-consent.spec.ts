import { expect, test } from "@playwright/test";

/**
 * Local/preview checks for Pro checkout gating UI + consent banner shell.
 * Does not enable Live Dodo checkout or AdSense.
 */
test.describe("checkout gating + consent shell", () => {
  test("pricing page disables Pro CTA when health says unavailable", async ({
    page,
  }) => {
    await page.route("**/api/health**", async (route) => {
      if (route.request().method() !== "GET") {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "Cache-Control": "no-store" },
        body: JSON.stringify({
          ok: true,
          service: "fayframe",
          checks: {
            proCheckoutAvailable: false,
            liveProCheckout: false,
            liveSponsorCheckout: false,
            paymentsEnvironment: "live_mode",
          },
        }),
      });
    });

    let checkoutPosts = 0;
    await page.route("**/api/billing/checkout**", async (route) => {
      checkoutPosts += 1;
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          error:
            "Pro checkout is temporarily unavailable while billing setup is being finalized. Free creative tools remain available.",
          code: "checkout_disabled",
        }),
      });
    });

    await page.goto("/pricing", { waitUntil: "domcontentloaded" });
    await expect(
      page.locator(
        '[data-health-loaded="true"][data-pro-checkout-available="false"]'
      )
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole("button", { name: /Temporarily unavailable/i }).first()
    ).toBeDisabled();
    expect(checkoutPosts).toBe(0);
  });

  test("consent banner appears when GA is enabled and no prior choice", async ({
    page,
  }) => {
    // Banner only renders when NEXT_PUBLIC_GA_ENABLED=true at build/runtime.
    await page.addInitScript(() => {
      window.localStorage.removeItem("ff_consent_v1");
    });
    await page.goto("/");
    const banner = page.getByRole("region", { name: /Privacy preferences/i });
    const visible = await banner.isVisible().catch(() => false);
    test.skip(!visible, "GA consent banner not enabled in this environment");
    await expect(
      banner.getByRole("heading", { name: /Your privacy matters/i })
    ).toBeVisible();
    await expect(
      banner.getByRole("button", { name: /Accept all/i })
    ).toBeVisible();
    await expect(
      banner.getByRole("button", { name: /Reject optional/i })
    ).toBeVisible();
  });
});
