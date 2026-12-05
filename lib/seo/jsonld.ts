import {
  getOrganizationLogoUrl,
  getSiteUrl,
  SITE_NAME,
} from "@/lib/seo/site";

export function organizationJsonLd() {
  const site = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: site,
    logo: getOrganizationLogoUrl(),
    email: "hello@fayframe.com",
  };
}

export function websiteJsonLd() {
  const site = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: site,
    inLanguage: "en",
    publisher: { "@type": "Organization", name: SITE_NAME, url: site },
  };
}

export function softwareApplicationJsonLd(opts: {
  name: string;
  description: string;
  url: string;
}) {
  const site = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: opts.name,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript. Requires HTML5.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      description: "Core editing workflows available without payment",
      url: `${site}/pricing`,
    },
    description: opts.description,
    url: opts.url,
    image: getOrganizationLogoUrl(),
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: site,
    },
  };
}

export function faqPageJsonLd(
  faqs: { q: string; a: string }[]
): Record<string, unknown> | null {
  if (!faqs.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function breadcrumbJsonLd(
  items: { name: string; path: string }[]
): Record<string, unknown> {
  const site = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${site}${item.path === "/" ? "" : item.path}`,
    })),
  };
}

export function articleJsonLd(opts: {
  headline: string;
  description?: string;
  path: string;
  datePublished: string;
  dateModified: string;
}) {
  const site = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: opts.headline,
    description: opts.description,
    datePublished: opts.datePublished,
    dateModified: opts.dateModified,
    author: { "@type": "Organization", name: SITE_NAME },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: {
        "@type": "ImageObject",
        url: getOrganizationLogoUrl(),
      },
    },
    mainEntityOfPage: `${site}${opts.path}`,
  };
}
