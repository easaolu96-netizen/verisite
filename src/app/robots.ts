import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private or useless to search engines. Reports stay crawlable so Google sees their noindex tag.
      disallow: ["/api/", "/admin", "/dashboard", "/auth/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
