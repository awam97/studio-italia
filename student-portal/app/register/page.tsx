import type { Metadata } from "next";
import RegisterForm from "./register-form";
import GoogleAuthButton from "../components/google-auth-button";
import AuthBrand from "../components/auth-brand";

export const metadata: Metadata = { title: "Create your student account", description: "Open a student account to apply to Italian universities with a personal advisor." };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ google?: string | string[] }> }) {
  const params = await searchParams;
  return (
    <main className="auth-page">
      <section className="auth-card">
        <AuthBrand />
        <div className="auth-content">
        <h1>Create your account</h1>
        <p>Open a student account to start your study application.</p>
        <RegisterForm />
        <GoogleAuthButton mode="register" status={typeof params.google === "string" ? params.google : undefined} />
        <p className="auth-switch">Already have an account? <a href="/login">Sign in</a></p>
        <p className="auth-note">What happens next: tell us where you want to study, and your advisor sets up your first phase.</p>
        </div>
      </section>
    </main>
  );
}
