import { requireSession } from "../../../lib/session";

const phases = [
  { number: "1", title: "Profile and eligibility", description: "Personal details, academic background, goals", status: "Complete", complete: true },
  { number: "2", title: "University selection", description: "Shortlist approved with your advisor", status: "Complete", complete: true },
  { number: "3", title: "Document preparation", description: "3 of 5 required files approved", status: "Open phase", current: true },
  { number: "4", title: "Visa application", description: "Unlocks after documents and payment are complete", status: "Locked" },
];

export default async function JourneyPage() {
  await requireSession("student");
  return (
    <main className="portal-shell">
      <aside className="portal-sidebar"><div className="portal-brand"><div className="portal-mark">S</div><div><strong>studio italia</strong><small>student portal</small></div></div><nav className="portal-nav" aria-label="Student navigation"><a href="/student">⌂ <span>Overview</span></a><a className="active" href="/student/journey">◌ <span>My journey</span></a><a href="/student#documents">▣ <span>Documents</span><em>2</em></a><a href="/student#appointments">◷ <span>Appointments</span></a><a href="/student#payments">€ <span>Payments</span></a><a href="/student#messages">♧ <span>Messages</span></a></nav><p className="portal-help">Need help?<br /><a href="/student#messages">Contact your advisor →</a></p></aside>
      <section className="portal-main">
        <header className="portal-topbar"><span className="portal-crumb">Student portal <b>/</b> <strong>My journey</strong></span><div className="portal-user"><span className="notification">♢<i /></span><span className="avatar">AM</span><strong>Amina M.</strong><span>⌄</span></div></header>
        <div className="portal-heading"><div><span className="portal-date">APPLICATION OVERVIEW</span><h1>My application journey</h1><p>Everything you need to study in Italy, in one clear path.</p></div><span className="status-pill attention">47% complete</span></div>
        <article className="portal-card journey-overview-card"><div className="journey-line">{["Profile", "University", "Documents", "Visa", "Arrival"].map((label, index) => <div className={`${index < 2 ? "done " : ""}${index === 2 ? "current" : ""}`} key={label}><i>{index < 2 ? "✓" : index + 1}</i><b>{label}</b><small>{index < 2 ? "Complete" : index === 2 ? "In progress" : "Locked"}</small></div>)}</div></article>
        <section className="journey-phase-list">{phases.map((phase) => <article className="portal-card journey-phase" key={phase.number}><span className={`phase-number ${phase.complete ? "complete" : ""} ${phase.current ? "current" : ""}`}>{phase.number}</span><div><h2>{phase.title}</h2><p>{phase.description}</p></div>{phase.current ? <button className="primary-button">Open phase</button> : <span className={`phase-status ${phase.complete ? "complete" : ""}`}>{phase.complete ? "✓ " : ""}{phase.status}</span>}</article>)}</section>
      </section>
    </main>
  );
}

