const roles = ["Student", "Advisor / Consultant — Admin"] as const;

export default function HomePage() {
  return (
    <main className="phase-page">
      <div className="phase-card">
        <span className="eyebrow">Studio Italia · Student portal</span>
        <h1>Your Italy study journey, in one place</h1>
        <p>
          Track your application, share documents, book advisor calls, and activate each phase securely.
        </p>

        <section className="roles" aria-labelledby="roles-title">
          <h2 id="roles-title">Secure workspaces</h2>
          <div className="role-grid">
            {roles.map((role) => (
              <div className="role-card" key={role}>
                <strong>{role}</strong>
                <span>Role-based access to the right tools, updates, and next actions.</span>
              </div>
            ))}
          </div>
        </section>

        <div className="status">✓ Secure access and application tracking enabled</div>
        <a className="primary-button link-button" href="/login">Sign in to the portal</a>
      </div>
    </main>
  );
}
