import { test, expect } from "@playwright/test";

async function seedConsent(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "ff_consent_v1",
      JSON.stringify({
        decided: true,
        analytics: false,
        advertising: false,
        version: 2,
        updatedAt: new Date().toISOString(),
      })
    );
  });
}

/** Inject a tiny PNG into the studio gallery input (avoids IMG.LY wait). */
async function injectStudioUpload(page: import("@playwright/test").Page) {
  await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 80;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no ctx");
    ctx.fillStyle = "#4a2";
    ctx.fillRect(0, 0, 64, 80);
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob((b) => res(b), "image/png")
    );
    if (!blob) throw new Error("blob failed");
    const file = new File([blob], "mobile-preview.png", { type: "image/png" });
    const input = document.querySelector(
      'input[type="file"]:not([capture])'
    ) as HTMLInputElement | null;
    if (!input) throw new Error("gallery input missing");
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

const VIEWPORTS = [
  { width: 320, height: 667 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
] as const;

for (const vp of VIEWPORTS) {
  test(`studio mobile preview has non-zero height @ ${vp.width}px`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(vp);
    await seedConsent(page);
    await page.goto("/studio");
    await injectStudioUpload(page);

    // Target the mobile shell only — desktop preview is display:none below md.
    const wrap = page.locator(".ff-mobile-studio .ff-canvas-wrap").first();
    await expect(wrap).toBeVisible({ timeout: 30000 });
    const info = await wrap.evaluate((el) => {
      const cs = getComputedStyle(el);
      const child = el.firstElementChild as HTMLElement | null;
      const childCs = child ? getComputedStyle(child) : null;
      return {
        tag: el.tagName,
        className: el.className,
        minHeight: cs.minHeight,
        height: cs.height,
        display: cs.display,
        overflow: cs.overflow,
        rect: el.getBoundingClientRect().toJSON(),
        childAspect: childCs?.aspectRatio,
        childHeight: childCs?.height,
        childRect: child?.getBoundingClientRect().toJSON(),
        imgCount: el.querySelectorAll("img").length,
        canvasCount: el.querySelectorAll("canvas").length,
        previewState: el.getAttribute("data-preview-state"),
      };
    });
    // Soft assert with diagnostics — height must be usable on mobile.
    if (!(info.rect.height > 180)) {
      throw new Error(
        `Preview collapsed: ${JSON.stringify(info, null, 2)}`
      );
    }

    const media = wrap.locator("canvas").first();
    await expect(media).toBeVisible({ timeout: 30000 });
  });
}

test("remove-bg mobile choose image opens gallery/camera sheet", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedConsent(page);
  await page.goto("/remove-background");

  // Ensure matchMedia sees a narrow viewport before click.
  const narrow = await page.evaluate(
    () => window.matchMedia("(max-width: 767px)").matches
  );
  expect(narrow).toBe(true);

  await page.locator(".ff-dropzone").click();
  await expect(page.getByRole("heading", { name: /add a photo/i })).toBeVisible({
    timeout: 10000,
  });
  await expect(
    page.getByRole("button", { name: /gallery/i })
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /take a photo/i })
  ).toBeVisible();
});
