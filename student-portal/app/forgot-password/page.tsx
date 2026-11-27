import ForgotPasswordForm from "./forgot-password-form";
import AuthBrand from "../components/auth-brand";
import LanguageSwitch from "../components/language-switch";
import { getTranslator } from "../../lib/i18n/server";

export async function generateMetadata() {
  const t = await getTranslator();
  return { title: t("Forgot password") };
}

export default async function ForgotPasswordPage() {
  const t = await getTranslator();
  return (
    <main className="auth-page">
      <section className="auth-card">
        <AuthBrand />
        <div className="auth-content">
          <LanguageSwitch className="auth-language" />
          <span className="eyebrow">{t("Account help")}</span>
          <h1>{t("Forgot your password?")}</h1>
          <p>{t("Enter the email you sign in with and we'll send you a link to choose a new password.")}</p>
          <ForgotPasswordForm />
          <p className="auth-switch">{t("Remembered it?")} <a href="/login">{t("Back to sign in")}</a></p>
        </div>
      </section>
    </main>
  );
}
