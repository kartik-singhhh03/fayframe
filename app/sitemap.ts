import type { MetadataRoute } from "next";
import { getSiteUrl, PUBLIC_ROUTES } from "@/lib/seo/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const site = getSiteUrl();
  return PUBLIC_ROUTES.map((route) => ({
    url: `${site}${route.path === "/" ? "" : route.path}`,
    lastModified: new Date(route.updated),
    changeFrequency: route.path === "/" ? "weekly" : "monthly",
    priority: route.path === "/" ? 1 : route.path.includes("how-to") ? 0.7 : 0.8,
  }));
}
