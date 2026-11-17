const roles = ["Student", "Advisor / Consultant — Admin"] as const;

export default function HomePage() {
  return (
    <main className="phase-page">
      <div className="phase-card">
        <span className="eyebrow">Studio Italia · Phase 1</span>
        <h1>Student portal foundation</h1>
        <p>
          The local TypeScript application is ready for the next implementation phase.
          The visual design will follow the committed LTR Figma screens.
        </p>

        <section className="roles" aria-labelledby="roles-title">
          <h2 id="roles-title">Initial roles</h2>
          <div className="role-grid">
            {roles.map((role) => (
              <div className="role-card" key={role}>
                <strong>{role}</strong>
                <span>Authentication and permissions will be added in Phase 2.</span>
              </div>
            ))}
          </div>
        </section>

        <div className="status">✓ TypeScript strict mode enabled</div>
        <a className="primary-button link-button" href="/login">Open Phase 2 login</a>
      </div>
    </main>
  );
}
