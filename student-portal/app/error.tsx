"use client";

import { useT } from "./components/i18n-provider";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  return <main className="phase-page"><section className="phase-card error-card"><span className="eyebrow">{t("Studio Italia · Portal")}</span><h1>{t("Something went wrong")}</h1><p>{t("We could not load this page. Try again, or return to the sign-in screen if the problem continues.")}</p><div className="error-actions"><button className="primary-button" type="button" onClick={() => reset()}>{t("Try again")}</button><a className="secondary-button" href="/login">{t("Return to sign in")}</a></div></section></main>;
}
