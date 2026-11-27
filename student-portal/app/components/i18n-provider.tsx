"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { DEFAULT_LOCALE, type Locale } from "../../lib/i18n/config";
import { createTranslator, type Translate } from "../../lib/i18n/translate";

const I18nContext = createContext<Translate>(createTranslator(DEFAULT_LOCALE));

/** Gives client components the visitor's language. The root layout reads it on the server and passes it in. */
export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const t = useMemo(() => createTranslator(locale), [locale]);
  return <I18nContext.Provider value={t}>{children}</I18nContext.Provider>;
}

/** Translator for client components: t("Sign in"), t.number(1234), t.date(value, options), t.locale. */
export function useT() {
  return useContext(I18nContext);
}
