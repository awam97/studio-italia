import type { Metadata } from "next";
import RegisterForm from "./register-form";
import GoogleAuthButton from "../components/google-auth-button";
import AuthBrand from "../components/auth-brand";
import LanguageSwitch from "../components/language-switch";
import { getTranslator } from "../../lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return { title: t("Create your student account"), description: t("Open a student account to apply to Italian universities with a personal advisor.") };
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ google?: string | string[] }> }) {
  const params = await searchParams;
  const t = await getTranslator();
  return (
    <main className="auth-page">
      <section className="auth-card">
        <AuthBrand />
        <div className="auth-content">
        <LanguageSwitch className="auth-language" />
        <h1>{t("Create your account")}</h1>
        <p>{t("Open a student account to start your study application.")}</p>
        <RegisterForm />
        <GoogleAuthButton mode="register" status={typeof params.google === "string" ? params.google : undefined} />
        <p className="auth-switch">{t("Already have an account?")} <a href="/login">{t("Sign in")}</a></p>
        <p className="auth-note">{t("What happens next: tell us where you want to study, and your advisor sets up your first phase.")}</p>
        </div>
      </section>
    </main>
  );
}
