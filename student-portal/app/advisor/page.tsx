import { canManageStudents, roleLabels } from "../../lib/roles";
import { requireSession } from "../../lib/session";

export default async function AdvisorPage() {
  await requireSession("advisor_admin");
  return (
    <main className="phase-page">
      <section className="phase-card">
        <span className="eyebrow">Authenticated area</span>
        <h1>Advisor workspace</h1>
        <p>You are signed in with the <strong>{roleLabels.advisor_admin}</strong> role.</p>
        <div className="status">
          {canManageStudents("advisor_admin") ? "✓ Student management permission loaded" : "Permission denied"}
        </div>
      </section>
    </main>
  );
}
