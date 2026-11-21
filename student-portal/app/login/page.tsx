import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand"><img src="/Studio-in-Italia-White.png" alt="Studio Italia" /></div>
        <div className="auth-content">
        <span className="eyebrow">Student portal</span>
        <h1>Welcome back</h1>
        <p>Sign in to continue your application journey.</p>
        <LoginForm />
        <p className="auth-switch">New student? <a href="/register">Create an account</a></p>
        {process.env.NODE_ENV !== "production" ? <div className="demo-help">
          <strong>Development demo accounts</strong>
          <span>Student: student@studio-italia.local / student123</span>
          <span>Advisor: advisor@studio-italia.local / advisor123</span>
        </div> : null}
        </div>
      </section>
    </main>
  );
}
