import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <span className="eyebrow">Studio Italia · Phase 2</span>
        <h1>Welcome back</h1>
        <p>Sign in to continue your application journey.</p>
        <LoginForm />
        <p className="auth-switch">New student? <a href="/register">Create an account</a></p>
        {process.env.NODE_ENV !== "production" ? <div className="demo-help">
          <strong>Development demo accounts</strong>
          <span>Student: student@studio-italia.local / student123</span>
          <span>Advisor: advisor@studio-italia.local / advisor123</span>
        </div> : null}
      </section>
    </main>
  );
}
