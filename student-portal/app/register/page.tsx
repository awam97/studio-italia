import RegisterForm from "./register-form";
import GoogleAuthButton from "../components/google-auth-button";
import AuthBrand from "../components/auth-brand";

export default function RegisterPage() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <AuthBrand />
        <div className="auth-content">
        <h1>Create your account</h1>
        <p>Open a student account to start your study application.</p>
        <RegisterForm />
        <div className="auth-divider"><span>or</span></div>
        <GoogleAuthButton mode="register" />
        <p className="auth-switch">Already have an account? <a href="/login">Sign in</a></p>
        <p className="auth-note">What happens next: tell us where you want to study, and your advisor sets up your first phase.</p>
        </div>
      </section>
    </main>
  );
}
