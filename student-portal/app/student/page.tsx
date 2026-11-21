import PortalLayout from "../components/portal-layout";
import EmptyStateCard from "../components/empty-state-card";
import UserAvatar from "../components/user-avatar";
import EditableApplicationDetails from "./applications/editable-application-details";
import { getLocalUser, getStudentAppointments, getStudentOverview } from "../../lib/local-repository";
import { requireSession } from "../../lib/session";

export default async function StudentPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [overview, appointments, profile] = await Promise.all([getStudentOverview(session.userId, applicationId), getStudentAppointments(session.userId, applicationId), getLocalUser(session.userId)]);
  const name = overview?.student?.name ?? profile?.name ?? "Student";
  const firstName = name.split(" ")[0];
  const todayLabel = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "2-digit", month: "long", year: "numeric" }).format(new Date()).toUpperCase();
  const hasApplication = Boolean(overview?.application);
  const advisorName = overview?.advisor?.name ?? "Your advisor";
  const advisorInitials = advisorName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const documents = overview?.documents ?? [];
  const notifications = overview?.notifications ?? [];
  const phases = overview?.phases ?? [];
  const progress = overview?.application?.progress ?? 0;
  const actionNeeded = documents.filter((document) => document.status === "REQUIRED" || document.status === "REJECTED").length;
  const appHref = (path: string) => overview?.application ? `${path}?applicationId=${encodeURIComponent(overview.application.id)}` : path;

  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Overview" counts={{ Documents: actionNeeded }} notificationCount={notifications.filter((notification) => !notification.read).length} applications={overview?.applications} applicationId={overview?.application?.id}>
    <div className="portal-heading">
      <div>
        <span className="portal-date">{todayLabel}</span>
        <h1>{hasApplication ? <>Good morning, {firstName} <span>✦</span></> : <>Welcome, {firstName}</>}</h1>
        <p>{hasApplication ? "Your next step is ready when you are." : "Start your first study application to begin your journey."}</p>
      </div>
      {hasApplication ? <a className="secondary-button" href={appHref("/student/messages")}>Message advisor</a> : null}
    </div>
    {hasApplication ? <div className="portal-grid">
      <section>
        <article className="portal-card progress-card">
          <div className="card-heading"><h2>{overview?.application?.title ?? "Your application journey"}</h2><a href={appHref("/student/journey")}>View full journey →</a></div>
          <div className="progress-summary"><div><strong>{progress}%</strong><span>completed</span></div><small>Estimated arrival: Sep 2027</small></div>
          <div className="progress-track"><i style={{ width: `${progress}%` }} /></div>
          <div className="journey-steps">{phases.map((phase) => <div className={phase.status === "COMPLETED" ? "done" : phase.status === "CURRENT" ? "current" : ""} key={phase.id}><b>{phase.name}</b><small>{phase.status === "COMPLETED" ? "Complete" : phase.status === "CURRENT" ? "In progress" : "Upcoming"}</small></div>)}</div>
        </article>
        {overview?.application ? <EditableApplicationDetails application={overview.application} /> : null}
        <div className="portal-info-grid">
          <article className="portal-card next-action-card"><h2>Next action</h2><div className="next-action"><span>{actionNeeded ? "Action required" : "You're up to date"}</span><h3>{actionNeeded ? "Review your document checklist" : "No document action needed"}</h3><p>{actionNeeded ? "Open your documents to upload or correct the files requested by your advisor." : "Your advisor will notify you when a new document is needed."}</p><a className="primary-button" href={appHref("/student/documents")}>Open documents <span>→</span></a></div></article>
          <article className="portal-card"><div className="card-heading"><h2>Recent documents</h2><a href={appHref("/student/documents")}>See all</a></div>{documents.length ? documents.slice(0, 3).map((document) => <DocumentRow key={document.id} name={document.name} status={document.status === "REQUIRED" || document.status === "REJECTED" ? "Action needed" : document.status === "PENDING_REVIEW" ? "In review" : "Approved"} attention={document.status === "REQUIRED" || document.status === "REJECTED"} />) : <p className="empty-state">No documents yet.</p>}</article>
        </div>
        <article className="portal-card support-card"><div className="card-heading"><h2>Support team</h2><a href={appHref("/student/messages")}>View team</a></div><div className="support-person">{overview?.advisor ? <UserAvatar userId={overview.advisor.id} name={overview.advisor.name} hasPhoto={Boolean(overview.advisor.avatarStorageKey)} className="support-avatar" /> : <span className="support-avatar">{advisorInitials}</span>}<p><strong>{advisorName}</strong> · Lead advisor<br /><small>Usually replies within 1 business day</small></p><a className="secondary-button" href={appHref("/student/messages")}>Message</a></div></article>
      </section>
      <aside className="portal-right-column">
        <article className="portal-card call-card"><div className="card-heading"><h2>Upcoming call</h2><a href={appHref("/student/appointments")}>Calendar →</a></div>{appointments[0] ? <><div className="call-detail"><span className="calendar-icon"><small>{new Intl.DateTimeFormat("en-GB", { month: "short" }).format(new Date(appointments[0].startsAt)).toUpperCase()}</small><b>{new Date(appointments[0].startsAt).getDate()}</b></span><p><strong>Consulting call</strong><small>{new Intl.DateTimeFormat("en-GB", { weekday: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(appointments[0].startsAt))} · 30 min</small></p></div><a className="primary-button" href={appHref("/student/appointments")}>View appointment</a></> : <><p className="empty-updates">No upcoming call booked.</p><a className="primary-button" href={appHref("/student/appointments")}>Book a call</a></>}</article>
        <article className="portal-card updates-card"><h2>Latest updates</h2>{notifications.slice(0, 3).map((notification) => <Update key={notification.id} text={notification.title} detail={notification.message} />)}{notifications.length === 0 ? <p className="empty-updates">No new updates.</p> : null}<a className="secondary-button full-width" href="/notifications">View all updates</a></article>
      </aside>
    </div> : <EmptyStateCard eyebrow="APPLICATION SETUP" title="You have no application yet" description="Choose your study destination, university, and study type. Your advisor is notified as soon as you create it." actionHref="/student/applications/new" actionLabel="Start an application" />}
  </PortalLayout>;
}

function DocumentRow({ name, status, attention = false }: { name: string; status: string; attention?: boolean }) {
  return <div className="document-row"><div><span className="file-icon">▤</span><p><strong>{name}</strong><small>{status}</small></p></div><span className={`status-pill ${attention ? "attention" : ""}`}>{status}</span></div>;
}

function Update({ text, detail }: { text: string; detail: string }) {
  return <div className="update-row"><small>Recent</small><i /><p><strong>{text}</strong><span>{detail}</span></p></div>;
}
