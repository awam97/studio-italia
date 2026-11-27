import type { MetadataRoute } from "next";
import { PUBLIC_PAGES, absoluteUrl } from "../lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PAGES.map((page) => ({
    url: absoluteUrl(page.path),
    changeFrequency: page.changeFrequency,
    priority: page.priority,
    ...("languages" in page ? { alternates: { languages: Object.fromEntries(Object.entries(page.languages).map(([lang, path]) => [lang, absoluteUrl(path)])) } } : {}),
  }));
}
