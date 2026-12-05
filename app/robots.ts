import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo/site";

/**
 * Robots policy for Fayframe.
 *
 * Search crawlers: allow public marketing + tool landings; disallow private
 * app surfaces. robots.txt is not auth — private pages also use noindex + auth.
 *
 * AI search vs training: see docs/seo/FAYFRAME_AI_CRAWLER_POLICY.md
 */
export default function robots(): MetadataRoute.Robots {
  const site = getSiteUrl();

  const privateDisallow = [
    "/studio",
    "/app",
    "/account",
    "/dashboard",
    "/admin",
    "/api/",
    "/auth/",
    "/advertise/status",
    "/advertise/pay",
    "/go/",
  ];

  const publicAllow = [
    "/",
    "/text-behind-image",
    "/remove-background",
    "/transparent-background",
    "/pricing",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
    "/how-to-use-text-behind-image",
    "/how-to-remove-background",
    "/advertise",
    "/llms.txt",
    "/llms-full.txt",
    "/og-image.png",
    "/brand/",
  ];

  return {
    rules: [
      {
        userAgent: "*",
        allow: publicAllow,
        disallow: privateDisallow,
      },
      // ChatGPT Search
      {
        userAgent: "OAI-SearchBot",
        allow: publicAllow,
        disallow: privateDisallow,
      },
      // Claude Search / user-initiated fetch
      {
        userAgent: "Claude-SearchBot",
        allow: publicAllow,
        disallow: privateDisallow,
      },
      {
        userAgent: "Claude-User",
        allow: publicAllow,
        disallow: privateDisallow,
      },
      // Model-training crawlers — denied unless owner explicitly opts in later
      {
        userAgent: "GPTBot",
        disallow: ["/"],
      },
      {
        userAgent: "ClaudeBot",
        disallow: ["/"],
      },
      // Google Search remains allowed via *; Google-Extended is separate (docs)
    ],
    sitemap: `${site}/sitemap.xml`,
    host: site.replace(/^https?:\/\//, ""),
  };
}
