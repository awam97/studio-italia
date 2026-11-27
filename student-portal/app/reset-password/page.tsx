import { isPasswordResetTokenValid } from "../../lib/password-reset";
import ResetPasswordForm from "./reset-password-form";
import AuthBrand from "../components/auth-brand";
import LanguageSwitch from "../components/language-switch";
import { getTranslator } from "../../lib/i18n/server";

export async function generateMetadata() {
  const t = await getTranslator();
  return { title: t("Reset password") };
}
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const t = await getTranslator();
  const valid = typeof token === "string" && token.length >= 20 && token.length <= 200 && await isPasswordResetTokenValid(token);
  return (
    <main className="auth-page">
      <section className="auth-card">
        <AuthBrand />
        <div className="auth-content">
          <LanguageSwitch className="auth-language" />
          <span className="eyebrow">{t("Account help")}</span>
          {valid ? <>
            <h1>{t("Choose a new password")}</h1>
            <p>{t("Pick a password you don't use anywhere else.")}</p>
            <ResetPasswordForm token={token} />
          </> : <>
            <h1>{t("This link has expired")}</h1>
            <p>{t("Reset links work once and expire after 1 hour. Ask for a new one and use the latest email.")}</p>
            <a className="primary-button auth-link-button" href="/forgot-password">{t("Send a new link")}</a>
          </>}
          <p className="auth-switch"><a href="/login">{t("Back to sign in")}</a></p>
        </div>
      </section>
    </main>
  );
}
