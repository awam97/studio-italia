// Languages the portal speaks. English is the source language: every string in the code is written in English
// and looked up in the Arabic dictionary (lib/i18n/ar.ts) when the visitor has chosen Arabic.
export const LOCALES = ["en", "ar"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** Cookie that remembers the visitor's language for a year. */
export const LOCALE_COOKIE = "lang";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

export function localeDir(locale: Locale) {
  return locale === "ar" ? "rtl" : "ltr";
}

/** Locale passed to Intl formatters. Arabic keeps Western digits (0-9), as most Arabic web apps do, so prices, dates and counts stay easy to compare with official documents. */
export function intlLocale(locale: Locale) {
  return locale === "ar" ? "ar-u-nu-latn" : "en-GB";
}

/** Name of each language written in that language, for the switcher. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", ar: "العربية" };
