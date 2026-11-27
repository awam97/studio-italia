import PortalLayout from "../components/portal-layout";
import EmptyStateCard from "../components/empty-state-card";
import UserAvatar from "../components/user-avatar";
import Icon from "../components/portal-icon";
import { Tabs } from "../components/compact-ui";
import EditableApplicationDetails from "./applications/editable-application-details";
import { getLocalUser, getStudentAppointments, getStudentOverview, getStudentPayments } from "../../lib/local-repository";
import { documentStatusChip, formatEuro, greeting, initialsOf, phasePaymentState, phasePriceLine, phaseStatusChip } from "../../lib/phase-display";
import { requireSession } from "../../lib/session";

type NextStep = { title: string; detail: string; action?: { label: string; href: string }; secondary?: { label: string; href: string } };

export default async function StudentPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [overview, appointments, profile, paymentData] = await Promise.all([getStudentOverview(session.userId, applicationId), getStudentAppointments(session.userId, applicationId), getLocalUser(session.userId), getStudentPayments(session.userId, applicationId)]);
  const name = overview?.student?.name ?? profile?.name ?? "Student";
  const firstName = name.split(" ")[0];
  const application = overview?.application;
  const advisorName = overview?.advisor?.name ?? "Your advisor";
  const advisorFirstName = overview?.advisor?.name?.split(" ")[0] ?? "your advisor";
  const documents = overview?.documents ?? [];
  const notifications = overview?.notifications ?? [];
  const phases = overview?.phases ?? [];
  const payments = paymentData.payments;
  const completed = phases.filter((phase) => phase.status === "COMPLETED").length;
  const actionDocuments = documents.filter((document) => document.status === "REQUIRED" || document.status === "REJECTED");
  const appHref = (path: string) => application ? `${path}?applicationId=${encodeURIComponent(application.id)}` : path;
  const nextAppointment = appointments[0];

  const currentPhase = phases.find((phase) => phase.status === "CURRENT");
  const paymentState = currentPhase ? phasePaymentState(currentPhase, payments) : undefined;
  const nextStep: NextStep = !currentPhase
    ? completed && completed === phases.length
      ? { title: "Your journey is complete", detail: "All phases are done. Your advisor is still here if you need anything.", action: { label: "Message advisor", href: appHref("/student/messages") } }
      : { title: "Your advisor is setting up your journey", detail: "You will be notified as soon as your first phase opens.", action: { label: "Message advisor", href: appHref("/student/messages") } }
    : paymentState === "unpaid"
      ? { title: `Pay for ${currentPhase.name}`, detail: `Your advisor starts ${currentPhase.name.toLowerCase()} as soon as phase ${currentPhase.order} is paid.`, action: { label: `Pay ${formatEuro(currentPhase.priceCents)}`, href: appHref("/student/payments") }, secondary: { label: "Message advisor", href: appHref("/student/messages") } }
      : paymentState === "processing"
        ? { title: "Your payment is processing", detail: `We will unlock ${currentPhase.name} once the payment is confirmed.`, action: { label: "View payment", href: appHref("/student/payments") }, secondary: { label: "Message advisor", href: appHref("/student/messages") } }
        : actionDocuments.length
          ? { title: actionDocuments.length === 1 ? `Upload ${actionDocuments[0].name}` : `Upload ${actionDocuments.length} documents`, detail: actionDocuments.some((document) => document.status === "REJECTED") ? "Your advisor asked for changes. Open your documents to see the note." : "Your advisor needs these to continue your application.", action: { label: "Open documents", href: appHref("/student/documents") }, secondary: { label: "Message advisor", href: appHref("/student/messages") } }
          : paymentState === "unpriced"
            ? { title: `${currentPhase.name} is being priced`, detail: "Your advisor sets the price for each phase, or moves you forward directly.", action: { label: "Message advisor", href: appHref("/student/messages") } }
            : { title: `${currentPhase.name} is in progress`, detail: `${advisorFirstName === "your advisor" ? "Your advisor" : advisorFirstName} is working on it. Book a call if you want to talk it through.`, action: nextAppointment ? { label: "View your call", href: appHref("/student/appointments") } : { label: "Book a call", href: appHref("/student/appointments") }, secondary: { label: "Message advisor", href: appHref("/student/messages") } };

  const dayLabel = (value: string | Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "Europe/Rome" }).format(new Date(value));
  const unreadUpdates = notifications.filter((notification) => !notification.read).length;

  const callPanel = <div className="tab-panel-body">
    {nextAppointment ? <div className="call-detail">
      <span className="calendar-icon"><small>{dayLabel(nextAppointment.startsAt, { month: "short" })}</small><b>{dayLabel(nextAppointment.startsAt, { day: "numeric" })}</b></span>
      <p><strong>Consulting call</strong><small>{dayLabel(nextAppointment.startsAt, { weekday: "long", hour: "2-digit", minute: "2-digit" })} · 30 min</small></p>
    </div> : <p className="muted-line">No call booked yet.</p>}
    <a className={nextAppointment ? "secondary-button" : "primary-button"} href={appHref("/student/appointments")}>{nextAppointment ? "Manage calls" : "Book a call"}</a>
  </div>;
  const documentsPanel = <div className="tab-panel-body">
    {documents.length ? <ul className="side-list">
      {documents.slice(0, 4).map((document) => {
        const chip = documentStatusChip[document.status] ?? documentStatusChip.APPROVED;
        return <li key={document.id}><span className="side-list-name"><Icon name="documents" size={16} />{document.name}</span><span className={`chip chip-${chip.tone}`}>{chip.label}</span></li>;
      })}
    </ul> : <div className="side-inline"><span className="chip chip-green">Up to date</span>Nothing requested</div>}
    <a className="text-link" href={appHref("/student/documents")}>All documents</a>
  </div>;
  const updatesPanel = <div className="tab-panel-body">
    {notifications.length ? <ul className="update-list">
      {notifications.slice(0, 3).map((notification) => <li className={notification.read ? "" : "unread"} key={notification.id}><i aria-hidden="true" /><div><strong>{notification.title}</strong><small>{notification.message}</small></div></li>)}
    </ul> : <p className="muted-line">No new updates.</p>}
    <a className="text-link" href="/notifications">All updates</a>
  </div>;

  return <PortalLayout role="student" name={name} initials={initialsOf(name)} active="Overview" counts={{ Documents: actionDocuments.length }} notificationCount={unreadUpdates} applications={overview?.applications} applicationId={application?.id}>
    <div className="portal-heading"><h1>{application ? `${greeting()}, ${firstName}` : `Welcome, ${firstName}`}</h1></div>
    {application ? <div className="overview-layout">
      <div className="overview-main">
        <section className="next-step-card" aria-labelledby="next-step-title">
          <div>
            <span className="next-step-eyebrow">Next step</span>
            <h2 id="next-step-title">{nextStep.title}</h2>
            <p>{nextStep.detail}</p>
          </div>
          <div className="next-step-actions">
            {nextStep.secondary ? <a className="next-step-secondary" href={nextStep.secondary.href}>{nextStep.secondary.label}</a> : null}
            {nextStep.action ? <a className="accent-button" href={nextStep.action.href}>{nextStep.action.label}</a> : null}
          </div>
        </section>

        <section className="portal-card journey-row-card">
          <div className="card-heading">
            <div className="journey-row-title"><h2>Your journey</h2><span>{completed} of {phases.length} · {application.progress}%</span></div>
            <a href={appHref("/student/journey")}>Details</a>
          </div>
          {phases.length ? <ol className="journey-stepper">
            {phases.map((phase) => <li className={`is-${phase.status.toLowerCase()}`} key={phase.id} title={`${phase.name} · ${phaseStatusChip(phase.status).label} · ${phasePriceLine(phase, payments)}`}>
              <span className="journey-stepper-dot">{phase.status === "COMPLETED" ? <Icon name="check" size={13} strokeWidth={2.6} /> : phase.order}</span>
              <strong>{phase.name}</strong>
              {phase.status === "CURRENT" ? <small>{phasePriceLine(phase, payments)}</small> : null}
            </li>)}
          </ol> : <p className="muted-line">Your advisor has not set up your phases yet.</p>}
        </section>

        <EditableApplicationDetails application={application} compact />
      </div>

      <aside className="overview-side">
        <section className="portal-card side-card side-tabs-card">
          <Tabs label="At a glance" tabs={[
            { id: "call", label: "Next call", content: callPanel },
            { id: "documents", label: "Documents", count: documents.length || undefined, content: documentsPanel },
            { id: "updates", label: "Updates", count: unreadUpdates || undefined, content: updatesPanel },
          ]} />
        </section>

        <section className="portal-card advisor-strip">
          {overview?.advisor ? <UserAvatar userId={overview.advisor.id} name={overview.advisor.name} hasPhoto={Boolean(overview.advisor.avatarStorageKey)} className="support-avatar" /> : <span className="support-avatar">{initialsOf(advisorName)}</span>}
          <p><strong>{advisorName}</strong><small>Your advisor</small></p>
          <a className="icon-button" href={appHref("/student/messages")} aria-label={`Message ${advisorName}`}><Icon name="messages" size={18} /></a>
        </section>
      </aside>
    </div> : <EmptyStateCard icon="applications" title="You have no application yet" description="Choose your university and type of study. Your advisor is notified as soon as you create it." actionHref="/student/applications/new" actionLabel="Start an application" />}
  </PortalLayout>;
}
