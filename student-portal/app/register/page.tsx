import RegisterForm from "./register-form";

export default function RegisterPage() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <span className="eyebrow">Studio Italia · Student portal</span>
        <h1>Create your account</h1>
        <p>Open a student account to start your study application.</p>
        <RegisterForm />
        <p className="auth-switch">Already have an account? <a href="/login">Sign in</a></p>
      </section>
    </main>
  );
}
