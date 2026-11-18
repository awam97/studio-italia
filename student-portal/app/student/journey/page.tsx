import { getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

const phases = [
  { number: "1", title: "Profile and eligibility", description: "Personal details, academic background, goals", status: "Complete", complete: true },
  { number: "2", title: "University selection", description: "Shortlist approved with your advisor", status: "Complete", complete: true },
  { number: "3", title: "Document preparation", description: "3 of 5 required files approved", status: "Open phase", current: true },
  { number: "4", title: "Visa application", description: "Unlocks after documents and payment are complete", status: "Locked" },
];

export default async function JourneyPage() {
  const session = await requireSession("student");
  const overview = await getStudentOverview(session.userId);
  const displayName = overview?.student?.name ?? "Student";
  const initials = displayName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const applicationPhases = overview?.phases ?? [];
  const progress = overview?.application.progress ?? 0;
  const journeySteps = applicationPhases.length ? applicationPhases : phases.map((phase, index) => ({ id: phase.number, name: phase.title, order: index + 1, status: phase.complete ? "COMPLETED" : phase.current ? "CURRENT" : "LOCKED", priceCents: 0 }));
  return (
    <main className="portal-shell">
      <aside className="portal-sidebar"><div className="portal-brand"><div className="portal-mark">S</div><div><strong>studio italia</strong><small>student portal</small></div></div><nav className="portal-nav" aria-label="Student navigation"><a href="/student">⌂ <span>Overview</span></a><a className="active" href="/student/journey">◌ <span>My journey</span></a><a href="/student#documents">▣ <span>Documents</span><em>2</em></a><a href="/student#appointments">◷ <span>Appointments</span></a><a href="/student#payments">€ <span>Payments</span></a><a href="/student#messages">♧ <span>Messages</span></a></nav><p className="portal-help">Need help?<br /><a href="/student#messages">Contact your advisor →</a></p></aside>
      <section className="portal-main">
        <header className="portal-topbar"><span className="portal-crumb">Student portal <b>/</b> <strong>My journey</strong></span><div className="portal-user"><span className="notification">♢<i /></span><span className="avatar">{initials}</span><strong>{displayName}</strong><span>⌄</span></div></header>
        <div className="portal-heading"><div><span className="portal-date">APPLICATION OVERVIEW</span><h1>My application journey</h1><p>Everything you need to study in Italy, in one clear path.</p></div><span className="status-pill attention">{progress}% complete</span></div>
        <article className="portal-card journey-overview-card"><div className="journey-line">{journeySteps.map((phase) => { const completed = phase.status === "COMPLETED"; const current = phase.status === "CURRENT"; return <div className={`${completed ? "done " : ""}${current ? "current" : ""}`} key={phase.id}><i>{completed ? "✓" : phase.order}</i><b>{phase.name}</b><small>{completed ? "Complete" : current ? "In progress" : "Locked"}</small></div>; })}</div></article>
        <section className="journey-phase-list">{journeySteps.map((phase) => { const completed = phase.status === "COMPLETED"; const current = phase.status === "CURRENT"; return <article className="portal-card journey-phase" key={phase.id}><span className={`phase-number ${completed ? "complete" : ""} ${current ? "current" : ""}`}>{phase.order}</span><div><h2>{phase.name}</h2><p>{completed ? "Completed with your advisor." : current ? "Your next available application step." : "Unlocks after the previous phase is completed."}</p></div>{current ? <a className="primary-button" href={phase.name.toLowerCase().includes("document") ? "/student/documents" : "/student/payments"}>Open phase</a> : <span className={`phase-status ${completed ? "complete" : ""}`}>{completed ? "✓ Complete" : "Locked"}</span>}</article>; })}</section>
      </section>
    </main>
  );
}

