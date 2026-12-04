/**
 * Studio font loading — works with COEP credentialless + Google Fonts CSS.
 * Never silently swap an unavailable font for a hardcoded default family.
 */

const loadedFamilies = new Set<string>();
const inflight = new Map<string, Promise<boolean>>();
let loadGeneration = 0;

export function quoteFontFamily(family: string): string {
  const trimmed = family.trim();
  if (!trimmed) return "sans-serif";
  // Already a stack / quoted / generic
  if (/[,']/.test(trimmed) || trimmed.startsWith('"')) return trimmed;
  if (/\s/.test(trimmed)) return `"${trimmed.replace(/"/g, "")}"`;
  return trimmed;
}

export function buildCanvasFont(
  weight: string | number,
  sizePx: number,
  family: string
): string {
  return `${weight} ${Math.max(1, sizePx)}px ${quoteFontFamily(family)}`;
}

function stylesheetId(family: string): string {
  return `ff-gf-${family.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function googleFontsHref(family: string): string {
  const q = encodeURIComponent(family).replace(/%20/g, "+");
  // Broad weight coverage for editor + export without downloading every axis.
  return `https://fonts.googleapis.com/css2?family=${q}:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,700&display=swap`;
}

function facesForFamily(family: string): FontFace[] {
  if (typeof document === "undefined" || !document.fonts) return [];
  const target = family.toLowerCase();
  return Array.from(document.fonts).filter(
    (face) => face.family.replace(/["']/g, "").toLowerCase() === target
  );
}

export function isEditorFontRegistered(family: string): boolean {
  return (
    loadedFamilies.has(family) ||
    facesForFamily(family).some((f) => f.status === "loaded")
  );
}

function injectStylesheet(family: string): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  const id = stylesheetId(family);
  const existing = document.getElementById(id) as HTMLLinkElement | null;
  if (existing) {
    if (existing.dataset.ffReady === "1") return Promise.resolve();
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error(`Font stylesheet failed: ${family}`)),
        { once: true }
      );
    });
  }

  return new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = googleFontsHref(family);
    link.dataset.ffFont = family;
    link.onload = () => {
      link.dataset.ffReady = "1";
      resolve();
    };
    link.onerror = () =>
      reject(new Error(`Font stylesheet failed: ${family}`));
    document.head.appendChild(link);
  });
}

/**
 * Ensure a catalogue font is available for DOM preview + canvas/export.
 * Returns false when the family could not be loaded (caller may keep prior face).
 */
export async function ensureFontLoaded(
  family: string,
  options?: { weight?: number | string; sizePx?: number; signalGeneration?: number }
): Promise<boolean> {
  const name = family.trim();
  if (!name || typeof document === "undefined" || !document.fonts) return false;

  const weight = options?.weight ?? 700;
  const sizePx = options?.sizePx ?? 72;
  const gen = options?.signalGeneration;

  if (inflight.has(name)) {
    const ok = await inflight.get(name)!;
    if (gen != null && gen !== loadGeneration) return false;
    return ok;
  }

  const run = (async () => {
    try {
      if (!isEditorFontRegistered(name)) {
        await injectStylesheet(name);
      }
      const spec = buildCanvasFont(weight, sizePx, name);
      await document.fonts.load(spec);
      // Also warm common preview sizes
      await document.fonts.load(buildCanvasFont(weight, 48, name));
      await document.fonts.ready;
      const registered = facesForFamily(name).length > 0;
      if (registered) loadedFamilies.add(name);
      return registered || document.fonts.check(spec);
    } catch {
      return false;
    }
  })();

  inflight.set(name, run);
  try {
    const ok = await run;
    if (gen != null && gen !== loadGeneration) return false;
    return ok;
  } finally {
    inflight.delete(name);
  }
}

/** Bump generation so stale loads do not apply after a newer selection. */
export function beginFontSelection(): number {
  loadGeneration += 1;
  return loadGeneration;
}

export function getFontSelectionGeneration(): number {
  return loadGeneration;
}

export async function ensureFontsLoaded(
  families: string[],
  options?: { weight?: number | string; sizePx?: number }
): Promise<void> {
  const unique = Array.from(
    new Set(families.map((f) => f.trim()).filter(Boolean))
  );
  await Promise.all(unique.map((f) => ensureFontLoaded(f, options)));
}

export const PRO_UPGRADE_EVENT = "ff-request-pro";

export function requestProUpgrade(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(PRO_UPGRADE_EVENT));
}
