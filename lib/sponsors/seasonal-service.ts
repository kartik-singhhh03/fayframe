import { createServiceSupabase } from "@/lib/billing/entitlements";
import {
  DEFAULT_SEASONAL_THEME,
  parseSeasonalThemeConfig,
  resolveActiveSeasonalTheme,
  SEASONAL_THEME_SETTING_KEY,
  type SeasonalThemeConfig,
  type SeasonalThemeId,
} from "@/lib/sponsors/seasonal-theme";

function db() {
  return createServiceSupabase();
}

export async function getSeasonalThemeConfig(): Promise<SeasonalThemeConfig> {
  try {
    const { data, error } = await db()
      .from("app_settings")
      .select("value")
      .eq("key", SEASONAL_THEME_SETTING_KEY)
      .maybeSingle();
    if (error || !data?.value) return { ...DEFAULT_SEASONAL_THEME };
    try {
      return parseSeasonalThemeConfig(JSON.parse(data.value));
    } catch {
      return { ...DEFAULT_SEASONAL_THEME };
    }
  } catch {
    return { ...DEFAULT_SEASONAL_THEME };
  }
}

export async function setSeasonalThemeConfig(
  config: SeasonalThemeConfig,
  admin: { id: string; email?: string | null }
): Promise<SeasonalThemeConfig> {
  const normalized = parseSeasonalThemeConfig(config);
  const { error } = await db().from("app_settings").upsert({
    key: SEASONAL_THEME_SETTING_KEY,
    value: JSON.stringify(normalized),
    updated_at: new Date().toISOString(),
    updated_by: admin.id,
  });
  if (error) throw new Error(error.message);
  return normalized;
}

export async function getActiveSeasonalThemeId(opts?: {
  isMobile?: boolean;
  now?: Date;
}): Promise<SeasonalThemeId> {
  const config = await getSeasonalThemeConfig();
  return resolveActiveSeasonalTheme(config, opts?.now ?? new Date(), {
    isMobile: opts?.isMobile,
  });
}
