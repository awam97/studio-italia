import { getStudentAppointments, getStudentOverview } from "../../lib/local-repository";
import { requireSession } from "../../lib/session";
import PortalLogout from "../portal-logout";

const journey = [
  { label: "Profile", state: "Complete", done: true },
  { label: "University", state: "Complete", done: true },
  { label: "Documents", state: "In progress", current: true },
  { label: "Visa", state: "Upcoming" },
  { label: "Arrival", state: "Upcoming" },
];

export default async function StudentPage() {
  const session = await requireSession("student");
  const overview = await getStudentOverview(session.userId);
  const appointments = await getStudentAppointments(session.userId);
  const firstName = overview?.student?.name.split(" ")[0] ?? "Amina";
  const displayName = overview?.student?.name ?? "Student";
  const initials = displayName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const progress = overview?.application.progress ?? 47;
  const documents = overview?.documents ?? [];
  const notifications = overview?.notifications ?? [];
  const actionNeededDocuments = documents.filter((document) => document.status === "REQUIRED" || document.status === "REJECTED").length;
  const todayLabel = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "2-digit", month: "long", year: "numeric" }).format(new Date()).toUpperCase();
  return (
    <main className="portal-shell">
      <aside className="portal-sidebar">
        <div className="portal-brand"><div className="portal-mark">S</div><div><strong>studio italia</strong><small>student portal</small></div></div>
        <nav className="portal-nav" aria-label="Student navigation">
          <a className="active" href="/student">⌂ <span>Overview</span></a><a href="/student/journey">◌ <span>My journey</span></a><a href="/student/documents">▣ <span>Documents</span><em>{actionNeededDocuments}</em></a><a href="/student/appointments">◷ <span>Appointments</span></a><a href="/student/payments">€ <span>Payments</span></a><a href="/student/messages">♧ <span>Messages</span></a>
        </nav>
        <p className="portal-help">Need help?<br /><a href="/student/messages">Contact your advisor →</a></p>
      </aside>
      <section className="portal-main">
        <header className="portal-topbar"><span className="portal-crumb">Student portal <b>/</b> <strong>Overview</strong></span><div className="portal-user"><a className="notification" href="/notifications" aria-label="View notifications">♢<i /></a><span className="avatar">{initials}</span><strong>{displayName}</strong><PortalLogout /></div></header>
        <div className="portal-heading"><div><span className="portal-date">{todayLabel}</span><h1>Good morning, {firstName} <span>✦</span></h1><p>Your next step is ready when you are.</p></div><button className="secondary-button">Message advisor</button></div>
        <div className="portal-grid">
          <section>
            <article className="portal-card progress-card" id="journey"><div className="card-heading"><h2>Your application journey</h2><a href="/student/journey">View full journey →</a></div><div className="progress-summary"><div><strong>{progress}%</strong><span>completed</span></div><small>Estimated arrival: Sep 2027</small></div><div className="progress-track"><i style={{ width: `${progress}%` }} /></div><div className="journey-steps">{journey.map((step) => <div className={`${step.done ? "done " : ""}${step.current ? "current" : ""}`} key={step.label}><b>{step.label}</b><small>{step.state}</small></div>)}</div></article>
            <div className="portal-info-grid"><article className="portal-card next-action-card"><h2>Next action</h2><div className="next-action"><span>{actionNeededDocuments ? "Action required" : "You're up to date"}</span><h3>{actionNeededDocuments ? "Review your document checklist" : "No document action needed"}</h3><p>{actionNeededDocuments ? "Open your documents to upload or correct the files requested by your advisor." : "Your advisor will notify you when a new document is needed."}</p><a className="primary-button" href="/student/documents">Open documents <span>→</span></a></div></article><article className="portal-card" id="documents"><div className="card-heading"><h2>Recent documents</h2><a href="/student/documents">See all</a></div>{documents.map((document) => <DocumentRow key={document.id} name={document.name} date={document.status === "REQUIRED" ? "Required" : document.status === "PENDING_REVIEW" ? "Awaiting review" : "Reviewed"} status={document.status === "REQUIRED" || document.status === "REJECTED" ? "Action needed" : document.status === "PENDING_REVIEW" ? "In review" : document.status === "APPROVED" ? "Approved" : document.status} attention={document.status === "REQUIRED" || document.status === "REJECTED"} />)}</article></div>
            <article className="portal-card support-card"><div className="card-heading"><h2>Support team</h2><a href="/student/messages">View team</a></div><div className="support-person"><span className="support-avatar">GC</span><p><strong>Giulia Conti</strong> · Lead advisor<br /><small>Usually replies within 1 business day</small></p><a className="secondary-button" href="/student/messages">Message</a></div></article>
          </section>
          <aside className="portal-right-column"><article className="portal-card call-card" id="appointments"><div className="card-heading"><h2>Upcoming call</h2><a href="/student/appointments">Calendar →</a></div>{appointments[0] ? <><div className="call-detail"><span className="calendar-icon"><small>{new Intl.DateTimeFormat("en-GB", { month: "short" }).format(new Date(appointments[0].startsAt)).toUpperCase()}</small><b>{new Date(appointments[0].startsAt).getDate()}</b></span><p><strong>Consulting call</strong><small>{new Intl.DateTimeFormat("en-GB", { weekday: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(appointments[0].startsAt))} CET · 30 min</small></p></div><a className="primary-button" href="/student/appointments">View appointment</a></> : <><p className="empty-updates">No upcoming call booked.</p><a className="primary-button" href="/student/appointments">Book a call</a></>}</article><article className="portal-card updates-card"><h2>Latest updates</h2>{notifications.slice(0, 3).map((notification) => <Update key={notification.id} time="Recent" text={notification.title} detail={notification.message} />)}{notifications.length === 0 ? <p className="empty-updates">No new updates.</p> : null}<a className="secondary-button full-width" href="/notifications">View all updates</a></article></aside>
        </div>
      </section>
    </main>
  );
}

function DocumentRow({ name, date, status, attention = false }: { name: string; date: string; status: string; attention?: boolean }) { return <div className="document-row"><div><span className="file-icon">▤</span><p><strong>{name}</strong><small>{date}</small></p></div><span className={`status-pill ${attention ? "attention" : ""}`}>{status}</span></div>; }
function Update({ time, text, detail }: { time: string; text: string; detail: string }) { return <div className="update-row"><small>{time}</small><i /><p><strong>{text}</strong><span>{detail}</span></p></div>; }
