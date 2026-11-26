import PortalLayout from "../components/portal-layout";
import EmptyStateCard from "../components/empty-state-card";
import UserAvatar from "../components/user-avatar";
import Icon from "../components/portal-icon";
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
  const todayLabel = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" }).format(new Date());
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

  return <PortalLayout role="student" name={name} initials={initialsOf(name)} active="Overview" counts={{ Documents: actionDocuments.length }} notificationCount={notifications.filter((notification) => !notification.read).length} applications={overview?.applications} applicationId={application?.id}>
    <div className="portal-heading">
      <div>
        <span className="portal-date">{todayLabel}</span>
        <h1>{application ? `${greeting()}, ${firstName}` : `Welcome, ${firstName}`}</h1>
      </div>
      {application ? <div className="page-actions hide-mobile"><a className="secondary-button" href="/student/applications/new"><Icon name="plus" size={16} />New application</a></div> : null}
    </div>
    {application ? <div className="overview-layout">
      <div className="overview-main">
        <section className="next-step-card" aria-labelledby="next-step-title">
          <div>
            <span className="next-step-eyebrow">Your next step</span>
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
            <div className="journey-row-title"><h2>Your journey</h2><span>{completed} of {phases.length} phases complete · {application.progress}%</span></div>
            <a href={appHref("/student/journey")}>View full journey</a>
          </div>
          {phases.length ? <ol className="journey-row">
            {phases.map((phase) => {
              const chip = phaseStatusChip(phase.status);
              return <li className={`journey-phase is-${phase.status.toLowerCase()}`} key={phase.id}>
                <span className="journey-phase-number">{phase.status === "COMPLETED" ? <Icon name="check" size={14} strokeWidth={2.4} /> : phase.order}</span>
                <strong>{phase.name}</strong>
                <span className={`chip chip-${chip.tone}`}>{chip.label}</span>
                <small>{phasePriceLine(phase, payments)}</small>
              </li>;
            })}
          </ol> : <p className="muted-line">Your advisor has not set up your phases yet.</p>}
        </section>

        <EditableApplicationDetails application={application} />
      </div>

      <aside className="overview-side">
        <section className="portal-card side-card">
          <div className="card-heading"><h2>Upcoming call</h2><a href={appHref("/student/appointments")}>Calendar</a></div>
          {nextAppointment ? <div className="call-detail">
            <span className="calendar-icon"><small>{new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "Europe/Rome" }).format(new Date(nextAppointment.startsAt))}</small><b>{new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: "Europe/Rome" }).format(new Date(nextAppointment.startsAt))}</b></span>
            <p><strong>Consulting call</strong><small>{new Intl.DateTimeFormat("en-GB", { weekday: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }).format(new Date(nextAppointment.startsAt))} · 30 min</small></p>
          </div> : <p className="muted-line">No call booked yet.</p>}
          <a className={nextAppointment ? "secondary-button" : "primary-button"} href={appHref("/student/appointments")}>{nextAppointment ? "View appointment" : "Book a call"}</a>
        </section>

        <section className="portal-card side-card">
          <div className="card-heading"><h2>Documents</h2><a href={appHref("/student/documents")}>See all</a></div>
          {documents.length ? <ul className="side-list">
            {documents.slice(0, 3).map((document) => {
              const chip = documentStatusChip[document.status] ?? documentStatusChip.APPROVED;
              return <li key={document.id}><span className="side-list-name"><Icon name="documents" size={16} />{document.name}</span><span className={`chip chip-${chip.tone}`}>{chip.label}</span></li>;
            })}
          </ul> : <div className="side-inline"><span className="chip chip-green">Up to date</span>Nothing requested</div>}
          {!documents.length ? <p className="muted-line small">Your advisor will notify you when a document is needed.</p> : null}
        </section>

        <section className="portal-card side-card support-card">
          <div className="support-person">
            {overview?.advisor ? <UserAvatar userId={overview.advisor.id} name={overview.advisor.name} hasPhoto={Boolean(overview.advisor.avatarStorageKey)} className="support-avatar" /> : <span className="support-avatar">{initialsOf(advisorName)}</span>}
            <p><strong>{advisorName}</strong><small>Your advisor · usually replies within 1 business day</small></p>
          </div>
          <a className="secondary-button" href={appHref("/student/messages")}><Icon name="messages" size={16} />Message</a>
        </section>

        <section className="portal-card side-card">
          <h2>Latest updates</h2>
          {notifications.length ? <ul className="update-list">
            {notifications.slice(0, 3).map((notification) => <li className={notification.read ? "" : "unread"} key={notification.id}><i aria-hidden="true" /><div><strong>{notification.title}</strong><small>{notification.message}</small></div></li>)}
          </ul> : <p className="muted-line">No new updates.</p>}
          <a className="text-link" href="/notifications">View all updates</a>
        </section>
      </aside>
    </div> : <EmptyStateCard icon="applications" title="You have no application yet" description="Choose your university and type of study. Your advisor is notified as soon as you create it." actionHref="/student/applications/new" actionLabel="Start an application" />}
  </PortalLayout>;
}
