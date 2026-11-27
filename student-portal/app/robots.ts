import type { MetadataRoute } from "next";
import { absoluteUrl } from "../lib/site";

// Crawlers may read the public pages. Portal and API paths are disallowed, and they also send
// X-Robots-Tag: noindex (proxy.ts) in case a crawler reaches them through a link.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/student/", "/advisor/", "/it-admin/", "/notifications", "/profile", "/change-password", "/reset-password"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
