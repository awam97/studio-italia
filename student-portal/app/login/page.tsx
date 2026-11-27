import type { Metadata } from "next";
import LoginForm from "./login-form";
import GoogleAuthButton from "../components/google-auth-button";
import AuthBrand from "../components/auth-brand";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ google?: string | string[] }> }) {
  const params = await searchParams;
  return (
    <main className="auth-page">
      <section className="auth-card">
        <AuthBrand />
        <div className="auth-content">
        <h1>Welcome back</h1>
        <p>Sign in to continue your application.</p>
        <LoginForm />
        <GoogleAuthButton mode="login" status={typeof params.google === "string" ? params.google : undefined} />
        <p className="auth-switch">New student? <a href="/register">Create an account</a></p>
        {process.env.NODE_ENV !== "production" ? <details className="demo-help">
          <summary>Development demo accounts</summary>
          <span>Student: student@studio-italia.local / student123</span>
          <span>Advisor: advisor@studio-italia.local / advisor123</span>
        </details> : null}
        </div>
      </section>
    </main>
  );
}
