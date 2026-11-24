import ForgotPasswordForm from "./forgot-password-form";

export const metadata = { title: "Forgot password · Studio Italia" };

export default function ForgotPasswordPage() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand" aria-hidden="true" />
        <div className="auth-content">
          <span className="eyebrow">Account help</span>
          <h1>Forgot your password?</h1>
          <p>Enter the email you sign in with and we&apos;ll send you a link to choose a new password.</p>
          <ForgotPasswordForm />
          <p className="auth-switch">Remembered it? <a href="/login">Back to sign in</a></p>
        </div>
      </section>
    </main>
  );
}
