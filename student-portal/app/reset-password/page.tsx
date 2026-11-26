import { isPasswordResetTokenValid } from "../../lib/password-reset";
import ResetPasswordForm from "./reset-password-form";
import AuthBrand from "../components/auth-brand";

export const metadata = { title: "Reset password · Studio Italia" };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const valid = typeof token === "string" && token.length >= 20 && token.length <= 200 && await isPasswordResetTokenValid(token);
  return (
    <main className="auth-page">
      <section className="auth-card">
        <AuthBrand />
        <div className="auth-content">
          <span className="eyebrow">Account help</span>
          {valid ? <>
            <h1>Choose a new password</h1>
            <p>Pick a password you don&apos;t use anywhere else.</p>
            <ResetPasswordForm token={token} />
          </> : <>
            <h1>This link has expired</h1>
            <p>Reset links work once and expire after 1 hour. Ask for a new one and use the latest email.</p>
            <a className="primary-button auth-link-button" href="/forgot-password">Send a new link</a>
          </>}
          <p className="auth-switch"><a href="/login">Back to sign in</a></p>
        </div>
      </section>
    </main>
  );
}
