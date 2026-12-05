import type { MetadataRoute } from "next";
import { getSiteUrl, PUBLIC_ROUTES, isNoindexPath } from "@/lib/seo/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const site = getSiteUrl();

  return PUBLIC_ROUTES.filter((route) => !isNoindexPath(route.path)).map(
    (route) => ({
      url: `${site}${route.path === "/" ? "" : route.path}`,
      lastModified: new Date(route.updated),
      changeFrequency:
        route.path === "/"
          ? "weekly"
          : route.path.includes("how-to")
            ? "monthly"
            : "monthly",
      priority:
        route.priority ??
        (route.path === "/" ? 1 : route.path.includes("how-to") ? 0.7 : 0.8),
    })
  );
}
