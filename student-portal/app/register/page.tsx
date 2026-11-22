import RegisterForm from "./register-form";
import GoogleAuthButton from "../components/google-auth-button";

export default function RegisterPage() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand" aria-hidden="true" />
        <div className="auth-content">
        <span className="eyebrow">Student portal</span>
        <h1>Create your account</h1>
        <p>Open a student account to start your study application.</p>
        <RegisterForm />
        <div className="auth-divider"><span>or</span></div>
        <GoogleAuthButton mode="register" />
        <p className="auth-switch">Already have an account? <a href="/login">Sign in</a></p>
        <p className="auth-note">Your advisor will guide you through every step after registration.</p>
        </div>
      </section>
    </main>
  );
}
