import PortalLayout from "../components/portal-layout";
import EmptyStateCard from "../components/empty-state-card";
import UserAvatar from "../components/user-avatar";
import Icon from "../components/portal-icon";
import { Tabs } from "../components/compact-ui";
import EditableApplicationDetails from "./applications/editable-application-details";
import { getLocalUser, getStudentAppointments, getStudentOverview, getStudentPayments } from "../../lib/local-repository";
import { documentStatusChip, formatEuro, greeting, initialsOf, phasePaymentState, phasePriceLine, phaseStatusChip } from "../../lib/phase-display";
import { requireSession } from "../../lib/session";
import { getTranslator } from "../../lib/i18n/server";

type NextStep = { title: string; detail: string; action?: { label: string; href: string }; secondary?: { label: string; href: string } };

export default async function StudentPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const t = await getTranslator();
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [overview, appointments, profile, paymentData] = await Promise.all([getStudentOverview(session.userId, applicationId), getStudentAppointments(session.userId, applicationId), getLocalUser(session.userId), getStudentPayments(session.userId, applicationId)]);
  const name = overview?.student?.name ?? profile?.name ?? t("Student");
  const firstName = name.split(" ")[0];
  const application = overview?.application;
  const advisorName = overview?.advisor?.name ?? t("Your advisor");
  const advisorFirstName = overview?.advisor?.name?.split(" ")[0];
  const documents = overview?.documents ?? [];
  const notifications = overview?.notifications ?? [];
  const phases = overview?.phases ?? [];
  const payments = paymentData.payments;
  const completed = phases.filter((phase) => phase.status === "COMPLETED").length;
  const actionDocuments = documents.filter((document) => document.status === "REQUIRED" || document.status === "REJECTED");
  const appHref = (path: string) => application ? `${path}?applicationId=${encodeURIComponent(application.id)}` : path;
  const nextAppointment = appointments[0];

  const currentPhase = phases.find((phase) => phase.status === "CURRENT");
  const phaseName = currentPhase ? t.dynamic(currentPhase.name) : "";
  const messageAdvisor = { label: t("Message advisor"), href: appHref("/student/messages") };
  const paymentState = currentPhase ? phasePaymentState(currentPhase, payments) : undefined;
  const nextStep: NextStep = !currentPhase
    ? completed && completed === phases.length
      ? { title: t("Your journey is complete"), detail: t("All phases are done. Your advisor is still here if you need anything."), action: messageAdvisor }
      : { title: t("Your advisor is setting up your journey"), detail: t("You will be notified as soon as your first phase opens."), action: messageAdvisor }
    : paymentState === "unpaid"
      ? { title: t("Pay for {phase}", { phase: phaseName }), detail: t("Your advisor starts {phase} as soon as phase {order} is paid.", { phase: t.locale === "en" ? phaseName.toLowerCase() : phaseName, order: currentPhase.order }), action: { label: t("Pay {amount}", { amount: formatEuro(currentPhase.priceCents, t) }), href: appHref("/student/payments") }, secondary: messageAdvisor }
      : paymentState === "processing"
        ? { title: t("Your payment is processing"), detail: t("We will unlock {phase} once the payment is confirmed.", { phase: phaseName }), action: { label: t("View payment"), href: appHref("/student/payments") }, secondary: messageAdvisor }
        : actionDocuments.length
          ? { title: actionDocuments.length === 1 ? t("Upload {document}", { document: t.dynamic(actionDocuments[0].name) }) : t("Upload {count} documents", { count: actionDocuments.length }), detail: actionDocuments.some((document) => document.status === "REJECTED") ? t("Your advisor asked for changes. Open your documents to see the note.") : t("Your advisor needs these to continue your application."), action: { label: t("Open documents"), href: appHref("/student/documents") }, secondary: messageAdvisor }
          : paymentState === "hidden"
            ? { title: t("{phase} price coming soon", { phase: phaseName }), detail: t("Your advisor shares the price once this phase is confirmed for you. You will be notified."), action: messageAdvisor }
          : paymentState === "unpriced"
            ? { title: t("{phase} is being priced", { phase: phaseName }), detail: t("Your advisor sets the price for each phase, or moves you forward directly."), action: messageAdvisor }
            : { title: t("{phase} is in progress", { phase: phaseName }), detail: advisorFirstName ? t("{name} is working on it. Book a call if you want to talk it through.", { name: advisorFirstName }) : t("Your advisor is working on it. Book a call if you want to talk it through."), action: nextAppointment ? { label: t("View your call"), href: appHref("/student/appointments") } : { label: t("Book a call"), href: appHref("/student/appointments") }, secondary: messageAdvisor };

  const dayLabel = (value: string | Date, options: Intl.DateTimeFormatOptions) => t.date(value, { ...options, timeZone: "Europe/Rome" });
  const unreadUpdates = notifications.filter((notification) => !notification.read).length;

  const callPanel = <div className="tab-panel-body">
    {nextAppointment ? <div className="call-detail">
      <span className="calendar-icon"><small>{dayLabel(nextAppointment.startsAt, { month: "short" })}</small><b>{dayLabel(nextAppointment.startsAt, { day: "numeric" })}</b></span>
      <p><strong>{t("Consulting call")}</strong><small>{dayLabel(nextAppointment.startsAt, { weekday: "long", hour: "2-digit", minute: "2-digit" })} · {t("30 min")}</small></p>
    </div> : <p className="muted-line">{t("No call booked yet.")}</p>}
    <a className={nextAppointment ? "secondary-button" : "primary-button"} href={appHref("/student/appointments")}>{nextAppointment ? t("Manage calls") : t("Book a call")}</a>
  </div>;
  const documentsPanel = <div className="tab-panel-body">
    {documents.length ? <ul className="side-list">
      {documents.slice(0, 4).map((document) => {
        const chip = documentStatusChip[document.status] ?? documentStatusChip.APPROVED;
        return <li key={document.id}><span className="side-list-name"><Icon name="documents" size={16} />{t.dynamic(document.name)}</span><span className={`chip chip-${chip.tone}`}>{t.dynamic(chip.label)}</span></li>;
      })}
    </ul> : <div className="side-inline"><span className="chip chip-green">{t("Up to date")}</span>{t("Nothing requested")}</div>}
    <a className="text-link" href={appHref("/student/documents")}>{t("All documents")}</a>
  </div>;
  const updatesPanel = <div className="tab-panel-body">
    {notifications.length ? <ul className="update-list">
      {notifications.slice(0, 3).map((notification) => <li className={notification.read ? "" : "unread"} key={notification.id}><i aria-hidden="true" /><div><strong>{t.dynamic(notification.title)}</strong><small>{t.dynamic(notification.message)}</small></div></li>)}
    </ul> : <p className="muted-line">{t("No new updates.")}</p>}
    <a className="text-link" href="/notifications">{t("All updates")}</a>
  </div>;

  return <PortalLayout role="student" name={name} initials={initialsOf(name)} active="Overview" counts={{ Documents: actionDocuments.length }} notificationCount={unreadUpdates} applications={overview?.applications} applicationId={application?.id}>
    <div className="portal-heading"><h1 className="keep-title">{application ? t("{greeting}, {name}", { greeting: greeting(new Date(), t), name: firstName }) : t("Welcome, {name}", { name: firstName })}</h1></div>
    {application ? <div className="overview-layout">
      <div className="overview-main">
        <section className="next-step-card" aria-labelledby="next-step-title">
          <div>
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
            <div className="journey-row-title"><h2 className="sr-only">{t("Your journey")}</h2><span>{t("{done} of {total}", { done: completed, total: phases.length })} · {t.number(application.progress / 100, { style: "percent" })}</span></div>
            <a href={appHref("/student/journey")}>{t("Details")}</a>
          </div>
          {phases.length ? <ol className="journey-stepper">
            {phases.map((phase) => <li className={`is-${phase.status.toLowerCase()}`} key={phase.id} title={`${t.dynamic(phase.name)} · ${t.dynamic(phaseStatusChip(phase.status).label)} · ${phasePriceLine(phase, payments, t)}`}>
              <span className="journey-stepper-dot">{phase.status === "COMPLETED" ? <Icon name="check" size={13} strokeWidth={2.6} /> : phase.order}</span>
              <strong>{t.dynamic(phase.name)}</strong>
              {phase.status === "CURRENT" ? <small>{phasePriceLine(phase, payments, t)}</small> : null}
            </li>)}
          </ol> : <p className="muted-line">{t("Your advisor has not set up your phases yet.")}</p>}
        </section>

        <EditableApplicationDetails application={application} compact />
      </div>

      <aside className="overview-side">
        <section className="portal-card side-card side-tabs-card">
          <Tabs label={t("At a glance")} tabs={[
            { id: "call", label: t("Next call"), content: callPanel },
            { id: "documents", label: t("Documents"), count: documents.length || undefined, content: documentsPanel },
            { id: "updates", label: t("Updates"), count: unreadUpdates || undefined, content: updatesPanel },
          ]} />
        </section>

        <section className="portal-card advisor-strip">
          {overview?.advisor ? <UserAvatar userId={overview.advisor.id} name={overview.advisor.name} hasPhoto={Boolean(overview.advisor.avatarStorageKey)} className="support-avatar" /> : <span className="support-avatar">{initialsOf(advisorName)}</span>}
          <p><strong>{advisorName}</strong><small>{t("Your advisor")}</small></p>
          <a className="icon-button" href={appHref("/student/messages")} aria-label={t("Message {name}", { name: advisorName })}><Icon name="messages" size={18} /></a>
        </section>
      </aside>
    </div> : <EmptyStateCard icon="applications" title={t("You have no application yet")} description={t("Choose your university and type of study. Your advisor is notified as soon as you create it.")} actionHref="/student/applications/new" actionLabel={t("Start an application")} />}
  </PortalLayout>;
}
