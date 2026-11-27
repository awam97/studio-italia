import { cookies, headers } from "next/headers";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from "./config";
import { createTranslator } from "./translate";

/** Header the proxy sets on /ar so the Arabic home page renders in Arabic whatever the cookie says. */
export const LOCALE_HEADER = "x-studio-locale";

/** The visitor's language: the /ar address first, then their saved choice, then English. */
export async function getLocale(): Promise<Locale> {
  const fromPath = (await headers()).get(LOCALE_HEADER);
  if (isLocale(fromPath)) return fromPath;
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(saved) ? saved : DEFAULT_LOCALE;
}

export async function getTranslator() {
  return createTranslator(await getLocale());
}
