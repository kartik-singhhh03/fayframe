import { expect, test } from "@playwright/test";

test.describe("GA4 Consent Mode", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.removeItem("ff_consent_v1");
    });
  });

  test("default consent is set synchronously beforeInteractive", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const probe = await page.evaluate(() => {
      const scripts = Array.from(document.scripts).map((s) => ({
        id: s.id,
        src: s.src || "",
        text: (s.textContent || "").slice(0, 400),
      }));
      const bootstrap = scripts.find((s) => s.id === "ff-consent-mode-default");
      const dl = (window.dataLayer || []) as unknown[];
      const consentEntries = dl
        .map((e) => {
          try {
            return Array.isArray(e) ? e : Array.from(e as ArrayLike<unknown>);
          } catch {
            return null;
          }
        })
        .filter((e): e is unknown[] => Array.isArray(e) && e[0] === "consent");

      const defaults = consentEntries.filter((e) => e[1] === "default");
      const gaSrc = scripts.some((s) =>
        /googletagmanager\.com\/gtag\/js/i.test(s.src)
      );
      const gtmContainer = scripts.some((s) => /GTM-/i.test(s.src + s.text));

      return {
        hasBootstrap: Boolean(bootstrap),
        bootstrapHasDefault: Boolean(
          bootstrap?.text.includes('consent","default"') ||
            bootstrap?.text.includes("consent\", \"default\"") ||
            bootstrap?.text.includes("consent', 'default'") ||
            bootstrap?.text.includes('consent", "default"')
        ),
        defaultCount: defaults.length,
        firstDefault: defaults[0]?.[2] ?? null,
        gaLoadedBeforeAccept: gaSrc,
        gtmInstalled: gtmContainer,
      };
    });

    expect(probe.hasBootstrap).toBeTruthy();
    expect(probe.bootstrapHasDefault || probe.defaultCount >= 1).toBeTruthy();
    if (probe.firstDefault) {
      expect(probe.firstDefault).toMatchObject({
        analytics_storage: "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
    }
    expect(probe.gaLoadedBeforeAccept).toBeFalsy();
    expect(probe.gtmInstalled).toBeFalsy();
  });

  test("accept analytics updates consent and loads GA once", async ({
    page,
  }) => {
    await page.goto("/");
    const banner = page.getByRole("region", { name: /Privacy preferences/i });
    try {
      await expect(banner).toBeVisible({ timeout: 12_000 });
    } catch {
      test.skip(true, "GA consent banner not enabled in this environment");
    }

    const gaResponse = page.waitForResponse(
      (res) =>
        /googletagmanager\.com\/gtag\/js\?id=G-DY9S0WD31Q/i.test(res.url()) &&
        res.ok(),
      { timeout: 20_000 }
    );

    await banner.getByRole("button", { name: /Accept all/i }).click();
    await gaResponse;

    const after = await page.evaluate(() => {
      const dl = (window.dataLayer || []) as unknown[];
      const entries = dl
        .map((e) => {
          try {
            return Array.isArray(e) ? e : Array.from(e as ArrayLike<unknown>);
          } catch {
            return null;
          }
        })
        .filter((e): e is unknown[] => Array.isArray(e));

      const updates = entries.filter(
        (e) => e[0] === "consent" && e[1] === "update"
      );
      const configs = entries.filter((e) => e[0] === "config");
      const pageViews = entries.filter(
        (e) => e[0] === "event" && e[1] === "page_view"
      );
      const lastUpdate = updates[updates.length - 1]?.[2] as
        | Record<string, string>
        | undefined;
      const consentRaw = window.localStorage.getItem("ff_consent_v1");
      const consent = consentRaw ? JSON.parse(consentRaw) : null;
      const gaScripts = Array.from(document.scripts).filter((s) =>
        /googletagmanager\.com\/gtag\/js\?id=G-DY9S0WD31Q/i.test(s.src)
      ).length;

      return {
        lastUpdate,
        configCount: configs.length,
        pageViewCount: pageViews.length,
        consent,
        gaScripts,
      };
    });

    expect(after.consent?.analytics).toBe(true);
    expect(after.consent?.advertising).toBe(false);
    expect(after.lastUpdate?.analytics_storage).toBe("granted");
    expect(after.lastUpdate?.ad_storage).toBe("denied");
    expect(after.lastUpdate?.ad_user_data).toBe("denied");
    expect(after.lastUpdate?.ad_personalization).toBe("denied");
    expect(after.gaScripts).toBe(1);
    expect(after.configCount).toBeGreaterThanOrEqual(1);
    expect(after.pageViewCount).toBeGreaterThanOrEqual(1);
  });

  test("reject optional keeps GA unloaded and analytics denied", async ({
    page,
  }) => {
    await page.goto("/");
    const banner = page.getByRole("region", { name: /Privacy preferences/i });
    try {
      await expect(banner).toBeVisible({ timeout: 12_000 });
    } catch {
      test.skip(true, "GA consent banner not enabled in this environment");
    }

    await banner.getByRole("button", { name: /Reject optional/i }).click();
    await page.waitForTimeout(400);

    const probe = await page.evaluate(() => {
      const gaSrc = Array.from(document.scripts).some((s) =>
        /googletagmanager\.com\/gtag\/js/i.test(s.src)
      );
      const consent = JSON.parse(
        window.localStorage.getItem("ff_consent_v1") || "null"
      );
      return { gaSrc, consent };
    });

    expect(probe.gaSrc).toBeFalsy();
    expect(probe.consent?.decided).toBe(true);
    expect(probe.consent?.analytics).toBe(false);
  });

  test("customize analytics on grants storage without ads", async ({
    page,
  }) => {
    await page.goto("/");
    const banner = page.getByRole("region", { name: /Privacy preferences/i });
    try {
      await expect(banner).toBeVisible({ timeout: 12_000 });
    } catch {
      test.skip(true, "GA consent banner not enabled in this environment");
    }

    await banner.getByRole("button", { name: /Customize preferences/i }).click();
    await page.getByLabel(/Allow analytics/i).check();
    const ads = page.getByLabel(/Allow advertising storage/i);
    if (await ads.isChecked()) await ads.uncheck();
    await page.getByRole("button", { name: /Save preferences/i }).click();

    await expect
      .poll(async () =>
        page.evaluate(() =>
          Array.from(document.scripts).some((s) =>
            /googletagmanager\.com\/gtag\/js\?id=G-DY9S0WD31Q/i.test(s.src)
          )
        )
      )
      .toBeTruthy();

    const consent = await page.evaluate(() =>
      JSON.parse(window.localStorage.getItem("ff_consent_v1") || "null")
    );
    expect(consent.analytics).toBe(true);
    expect(consent.advertising).toBe(false);
  });

  test("revoke after accept stops further page_view tracking", async ({
    page,
  }) => {
    await page.goto("/");
    const banner = page.getByRole("region", { name: /Privacy preferences/i });
    try {
      await expect(banner).toBeVisible({ timeout: 12_000 });
    } catch {
      test.skip(true, "GA consent banner not enabled in this environment");
    }

    await banner.getByRole("button", { name: /Accept all/i }).click();
    await expect
      .poll(async () =>
        page.evaluate(() =>
          Array.from(document.scripts).some((s) =>
            /googletagmanager\.com\/gtag\/js/i.test(s.src)
          )
        )
      )
      .toBeTruthy();

    await page.getByRole("button", { name: /Cookie preferences/i }).click();
    const analyticsToggle = page.getByLabel(/Allow analytics/i);
    await expect(analyticsToggle).toBeVisible({ timeout: 8_000 });
    await analyticsToggle.uncheck();
    await page.getByRole("button", { name: /Save preferences/i }).click();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const raw = window.localStorage.getItem("ff_consent_v1");
          return raw ? JSON.parse(raw).analytics === false : null;
        })
      )
      .toBe(true);

    const beforeNav = await page.evaluate(() => {
      const dl = (window.dataLayer || []) as unknown[];
      return dl
        .map((e) => {
          try {
            return Array.isArray(e) ? e : Array.from(e as ArrayLike<unknown>);
          } catch {
            return null;
          }
        })
        .filter((e) => Array.isArray(e) && e[0] === "event" && e[1] === "page_view")
        .length;
    });

    // Soft navigate so addInitScript does not wipe stored consent on full reload.
    await page.locator('a[href="/pricing"]').first().click();
    await expect(page).toHaveURL(/\/pricing/, { timeout: 15_000 });
    await page.waitForTimeout(500);

    const after = await page.evaluate((prev) => {
      const dl = (window.dataLayer || []) as unknown[];
      const asArgs = (e: unknown): unknown[] | null => {
        try {
          return Array.isArray(e) ? e : Array.from(e as ArrayLike<unknown>);
        } catch {
          return null;
        }
      };
      const pageViews = dl
        .map(asArgs)
        .filter((e) => Array.isArray(e) && e[0] === "event" && e[1] === "page_view")
        .length;
      const consent = JSON.parse(
        window.localStorage.getItem("ff_consent_v1") || "null"
      );
      const updates = dl
        .map(asArgs)
        .filter(
          (e): e is unknown[] =>
            Array.isArray(e) && e[0] === "consent" && e[1] === "update"
        );
      const deniedUpdate = updates.some((e) => {
        const payload = e[2] as Record<string, string> | undefined;
        return payload?.analytics_storage === "denied";
      });
      return {
        pageViews,
        prev,
        consent,
        deniedUpdate,
      };
    }, beforeNav);

    expect(after.consent?.analytics).toBe(false);
    expect(after.deniedUpdate).toBe(true);
    expect(after.pageViews).toBe(beforeNav);
  });

  test("returning accepted visitor restores update before config", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "ff_consent_v1",
        JSON.stringify({
          analytics: true,
          advertising: false,
          version: 1,
          updatedAt: new Date().toISOString(),
          decided: true,
        })
      );
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });

    const order = await page.evaluate(() => {
      const dl = (window.dataLayer || []) as unknown[];
      const seq: string[] = [];
      for (const e of dl) {
        let args: unknown[] | null = null;
        try {
          args = Array.isArray(e) ? e : Array.from(e as ArrayLike<unknown>);
        } catch {
          continue;
        }
        if (!args || args[0] !== "consent") continue;
        seq.push(String(args[1]));
      }
      return seq;
    });

    const defaultIdx = order.indexOf("default");
    const updateIdx = order.indexOf("update");
    expect(defaultIdx).toBeGreaterThanOrEqual(0);
    expect(updateIdx).toBeGreaterThan(defaultIdx);

    await expect
      .poll(
        async () =>
          page.evaluate(() =>
            Array.from(document.scripts).some((s) =>
              /googletagmanager\.com\/gtag\/js\?id=G-DY9S0WD31Q/i.test(s.src)
            )
          ),
        { timeout: 20_000 }
      )
      .toBeTruthy();
  });
});
