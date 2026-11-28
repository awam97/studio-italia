"use client";

import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, LOCALE_NAMES, type Locale } from "../../lib/i18n/config";
import { useT } from "./i18n-provider";

/** Saves the visitor's language and reloads, so the whole page (direction, fonts, dates) switches at once. */
export function switchLanguage(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
  // Signed-in people also get their emails in this language. keepalive lets the request finish during the reload.
  void fetch("/api/profile/locale", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale }), keepalive: true }).catch(() => undefined);
  // The Arabic home page has its own address; everywhere else the same address re-renders in the new language.
  const { pathname, search, hash } = window.location;
  if (pathname === "/ar" && locale === "en") window.location.assign(`/${search}${hash}`);
  else if (pathname === "/" && locale === "ar") window.location.assign(`/ar${search}${hash}`);
  else window.location.reload();
}

function GlobeIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" /></svg>;
}

/** One button that offers the other language, written in that language ("العربية" on English pages, "English" on Arabic ones). */
export default function LanguageSwitch({ className = "language-switch", withIcon = true }: { className?: string; withIcon?: boolean }) {
  const t = useT();
  const other: Locale = t.locale === "ar" ? "en" : "ar";
  return <button type="button" className={className} lang={other} onClick={() => switchLanguage(other)} aria-label={other === "ar" ? "التبديل إلى العربية" : "Switch to English"}>
    {withIcon ? <GlobeIcon /> : null}<span>{LOCALE_NAMES[other]}</span>
  </button>;
}
