import { getTranslator } from "../lib/i18n/server";

export default async function NotFound() {
  const t = await getTranslator();
  return <main className="phase-page"><section className="phase-card error-card"><span className="eyebrow">{t("Studio Italia · Portal")}</span><h1>{t("Page not found")}</h1><p>{t("The page you requested does not exist or is no longer available.")}</p><div className="error-actions"><a className="primary-button" href="/login">{t("Go to sign in")}</a><a className="secondary-button" href="/">{t("Portal home")}</a></div></section></main>;
}
