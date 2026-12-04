/**
 * Seasonal decoration config for the homepage sponsor showcase.
 * Stored in app_settings; activated only when enabled + within the date window.
 */

export const SEASONAL_THEMES = [
  "none",
  "christmas",
  "new_year",
  "valentine",
  "spring",
  "summer",
  "autumn",
  "diwali",
  "eid",
  "halloween",
] as const;

export type SeasonalThemeId = (typeof SEASONAL_THEMES)[number];

export type SeasonalThemeConfig = {
  theme: SeasonalThemeId;
  enabled: boolean;
  /** ISO timestamp — inclusive start. Null = no lower bound when enabled. */
  startsAt: string | null;
  /** ISO timestamp — exclusive end. Null = no upper bound when enabled. */
  endsAt: string | null;
  showDesktop: boolean;
  showMobile: boolean;
};

export const DEFAULT_SEASONAL_THEME: SeasonalThemeConfig = {
  theme: "none",
  enabled: false,
  startsAt: null,
  endsAt: null,
  showDesktop: true,
  showMobile: true,
};

export const SEASONAL_THEME_SETTING_KEY = "sponsor_seasonal_theme";

export function isSeasonalThemeId(value: unknown): value is SeasonalThemeId {
  return (
    typeof value === "string" &&
    (SEASONAL_THEMES as readonly string[]).includes(value)
  );
}

export function parseSeasonalThemeConfig(raw: unknown): SeasonalThemeConfig {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SEASONAL_THEME };
  const o = raw as Record<string, unknown>;
  const theme = isSeasonalThemeId(o.theme) ? o.theme : "none";
  return {
    theme,
    enabled: o.enabled === true,
    startsAt: typeof o.startsAt === "string" && o.startsAt ? o.startsAt : null,
    endsAt: typeof o.endsAt === "string" && o.endsAt ? o.endsAt : null,
    showDesktop: o.showDesktop !== false,
    showMobile: o.showMobile !== false,
  };
}

/**
 * Server-side activation check. Never invents festival dates —
 * only honors the admin-configured window.
 */
export function resolveActiveSeasonalTheme(
  config: SeasonalThemeConfig,
  now = new Date(),
  opts?: { isMobile?: boolean }
): SeasonalThemeId {
  if (!config.enabled || config.theme === "none") return "none";
  if (opts?.isMobile === true && !config.showMobile) return "none";
  if (opts?.isMobile === false && !config.showDesktop) return "none";

  const t = now.getTime();
  if (config.startsAt) {
    const start = Date.parse(config.startsAt);
    if (!Number.isFinite(start) || t < start) return "none";
  }
  if (config.endsAt) {
    const end = Date.parse(config.endsAt);
    if (!Number.isFinite(end) || t >= end) return "none";
  }
  return config.theme;
}

export const SEASONAL_THEME_LABELS: Record<SeasonalThemeId, string> = {
  none: "None / Original Fayframe",
  christmas: "Christmas / Winter",
  new_year: "New Year",
  valentine: "Valentine's",
  spring: "Spring",
  summer: "Summer",
  autumn: "Autumn",
  diwali: "Diwali",
  eid: "Eid",
  halloween: "Halloween",
};
