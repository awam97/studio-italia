import { redirect } from "next/navigation";
import { getHomePath, requireSession } from "../../lib/session";
import ChangePasswordForm from "./change-password-form";
import PortalLogout from "../portal-logout";
import AuthBrand from "../components/auth-brand";
import LanguageSwitch from "../components/language-switch";
import { getTranslator } from "../../lib/i18n/server";

export async function generateMetadata() {
  const t = await getTranslator();
  return { title: t("Choose your password") };
}

export default async function ChangePasswordPage() {
  const session = await requireSession(undefined, { allowPasswordChange: true });
  if (!session.mustChangePassword) redirect(getHomePath(session.role));
  const t = await getTranslator();
  return (
    <main className="auth-page">
      <section className="auth-card">
        <AuthBrand />
        <div className="auth-content">
          <LanguageSwitch className="auth-language" />
          <span className="eyebrow">{t("First sign-in")}</span>
          <h1>{t("Choose your own password")}</h1>
          <p>{t("Your account was created with a temporary password. Set a new one to continue to the portal.")}</p>
          <ChangePasswordForm />
          <div className="auth-switch"><PortalLogout /></div>
        </div>
      </section>
    </main>
  );
}
