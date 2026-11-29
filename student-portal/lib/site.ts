// The public address of the site, used for canonical links, the sitemap, robots.txt, social previews
// and structured data. It is the custom domain; SITE_URL overrides it (for example on a test deployment).
const DEFAULT_SITE_URL = "https://studioinitalia.net";

function resolveSiteUrl() {
  const configured = process.env.SITE_URL?.trim().replace(/\/+$/, "");
  return configured?.startsWith("https://") ? configured : DEFAULT_SITE_URL;
}

export const SITE_URL = resolveSiteUrl();
export const SITE_NAME = "Studio Italia";
export const SITE_BRAND = "Studio in Italia";
export const SITE_DESCRIPTION = "Apply to Italian universities with a personal advisor. Compare bachelor and master programmes, upload your documents and prepare your study visa in one portal.";

// Open Graph settings shared by every page. A page that sets its own openGraph replaces the parent's
// object entirely, so spread this in rather than writing openGraph from scratch.
export const BASE_OPEN_GRAPH = {
  type: "website" as const,
  siteName: SITE_BRAND,
  locale: "en_GB",
  images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Studio in Italia: your Italian degree, with an advisor at every step" }],
};

export function absoluteUrl(path = "/") {
  return new URL(path, `${SITE_URL}/`).toString();
}

// Pages search engines may list. Everything else (sign-in, the portal, the API) stays out of the index.
export const PUBLIC_PAGES = [
  { path: "/", changeFrequency: "weekly", priority: 1, languages: { en: "/", ar: "/ar" } },
  { path: "/ar", changeFrequency: "weekly", priority: 0.9, languages: { en: "/", ar: "/ar" } },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.3 },
  { path: "/delete-account", changeFrequency: "yearly", priority: 0.1 },
] as const;
