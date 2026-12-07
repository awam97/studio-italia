import { STANDARD_APPLICATION_PHASES } from "../../lib/application-phases";
import { getTranslator } from "../../lib/i18n/server";

/** Navy side panel shared by sign in, register and the account-help screens. */
export default async function AuthBrand() {
  const t = await getTranslator();
  return <aside className="auth-brand">
    <a className="auth-logo" href="/" aria-label={t("Studio in Italia home")}><img src="/madavia-logo-on-navy.svg" alt="Madavia" width={387} height={96} /></a>
    <div className="auth-brand-copy">
      <h2>{t("Study in Italy, one clear step at a time.")}</h2>
      <ol className="auth-brand-phases">{STANDARD_APPLICATION_PHASES.map((phase) => <li key={phase.order}><span>{phase.order}</span>{t.dynamic(phase.name)}</li>)}</ol>
      <ul className="auth-brand-facts"><li>{t("One advisor for every student")}</li><li>{t("Official MUR university data")}</li></ul>
    </div>
  </aside>;
}
