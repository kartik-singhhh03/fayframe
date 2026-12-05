/**
 * International SEO architecture (planned).
 *
 * Locales below are candidates only. Do NOT publish locale routes until
 * complete translations + QA exist. Until then, the site is English-only
 * with html lang="en" and no hreflang cluster.
 */

export type PlannedLocale = {
  code: string;
  hreflang: string;
  label: string;
  /** URL prefix when published (empty for default English) */
  pathPrefix: string;
  status: "published" | "planned";
};

export const PLANNED_LOCALES: PlannedLocale[] = [
  {
    code: "en",
    hreflang: "en",
    label: "English",
    pathPrefix: "",
    status: "published",
  },
  {
    code: "es",
    hreflang: "es",
    label: "Español",
    pathPrefix: "/es",
    status: "planned",
  },
  {
    code: "pt-BR",
    hreflang: "pt-BR",
    label: "Português (Brasil)",
    pathPrefix: "/pt-br",
    status: "planned",
  },
  {
    code: "de",
    hreflang: "de",
    label: "Deutsch",
    pathPrefix: "/de",
    status: "planned",
  },
  {
    code: "fr",
    hreflang: "fr",
    label: "Français",
    pathPrefix: "/fr",
    status: "planned",
  },
  {
    code: "ja",
    hreflang: "ja",
    label: "日本語",
    pathPrefix: "/ja",
    status: "planned",
  },
  {
    code: "hi",
    hreflang: "hi",
    label: "हिन्दी",
    pathPrefix: "/hi",
    status: "planned",
  },
];

export function publishedLocales() {
  return PLANNED_LOCALES.filter((l) => l.status === "published");
}

/**
 * When multiple locales are published, build reciprocal alternates.languages
 * including x-default pointing at the English home/canonical.
 */
export function buildHreflangAlternates(
  pathWithoutLocale: string,
  siteUrl: string
): Record<string, string> | undefined {
  const published = publishedLocales();
  if (published.length < 2) return undefined;

  const languages: Record<string, string> = {};
  for (const locale of published) {
    const suffix =
      pathWithoutLocale === "/"
        ? ""
        : pathWithoutLocale.startsWith("/")
          ? pathWithoutLocale
          : `/${pathWithoutLocale}`;
    languages[locale.hreflang] = `${siteUrl}${locale.pathPrefix}${suffix}`;
  }
  languages["x-default"] = `${siteUrl}${
    pathWithoutLocale === "/" ? "" : pathWithoutLocale
  }`;
  return languages;
}
