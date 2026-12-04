import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo/site";

export default function robots(): MetadataRoute.Robots {
  const site = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/text-behind-image",
          "/remove-background",
          "/pricing",
          "/about",
          "/contact",
          "/privacy",
          "/terms",
          "/how-to-use-text-behind-image",
          "/how-to-remove-background",
          "/advertise",
        ],
        disallow: [
          "/studio",
          "/app",
          "/account",
          "/dashboard",
          "/admin",
          "/api/",
          "/auth/",
          "/advertise/status",
        ],
      },
    ],
    sitemap: `${site}/sitemap.xml`,
  };
}
