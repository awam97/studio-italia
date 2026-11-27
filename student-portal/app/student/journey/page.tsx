import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import Icon from "../../components/portal-icon";
import { getLocalUser, getStudentOverview, getStudentPayments } from "../../../lib/local-repository";
import { initialsOf, phasePaymentState, phasePriceLine } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";

export default async function JourneyPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const t = await getTranslator();
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [overview, profile, paymentData] = await Promise.all([getStudentOverview(session.userId, applicationId), getLocalUser(session.userId), getStudentPayments(session.userId, applicationId)]);
  const name = overview?.student?.name ?? profile?.name ?? t("Student");
  const phases = overview?.phases ?? [];
  const application = overview?.application;
  const progress = application?.progress ?? 0;
  const completed = phases.filter((phase) => phase.status === "COMPLETED").length;
  const documentsToDo = (overview?.documents ?? []).filter((document) => document.status === "REQUIRED" || document.status === "REJECTED").length;
  const appHref = (path: string) => application ? `${path}?applicationId=${encodeURIComponent(application.id)}` : path;

  return <PortalLayout role="student" name={name} initials={initialsOf(name)} active="My journey" applications={overview?.applications} applicationId={application?.id}>
    <div className="portal-heading"><h1>{t("My journey")}{application && phases.length ? <span className="heading-count">{t("{done} of {total}", { done: completed, total: phases.length })} · {t.number(progress / 100, { style: "percent" })}</span> : null}</h1></div>
    {application && phases.length ? <>
      <div className="progress-bar journey-heading-progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={t("Journey progress")}><i style={{ width: `${progress}%` }} /></div>
      <ol className="journey-timeline">
        {phases.map((phase, index) => {
          const isCompleted = phase.status === "COMPLETED";
          const isCurrent = phase.status === "CURRENT";
          const payment = phasePaymentState(phase, paymentData.payments);
          const previous = phases[index - 1];
          const action = isCurrent ? payment === "unpaid" || payment === "processing" ? { label: payment === "processing" ? t("View payment") : t("Pay"), href: appHref("/student/payments") } : documentsToDo ? { label: t("Upload documents"), href: appHref("/student/documents") } : { label: t("Message advisor"), href: appHref("/student/messages") } : null;
          return <li className={`journey-step is-${phase.status.toLowerCase()}`} key={phase.id}>
            <div className="journey-step-marker"><span>{isCompleted ? <Icon name="check" size={16} strokeWidth={2.4} /> : isCurrent ? phase.order : <Icon name="lock" size={14} />}</span><i aria-hidden="true" /></div>
            <div className="portal-card journey-step-card">
              <div className="journey-step-text">
                <div className="journey-step-title"><strong>{t.dynamic(phase.name)}</strong><span className={`chip ${isCompleted ? "chip-green" : isCurrent ? "chip-orange" : "chip-grey"}`}>{isCompleted ? t("Completed") : isCurrent ? t("In progress") : t("Locked")}</span></div>
                {isCompleted ? null : <small>{isCurrent ? payment === "unpaid" ? t("Pay for this phase so your advisor can start.") : payment === "processing" ? t("Your payment is being confirmed.") : documentsToDo ? (documentsToDo === 1 ? t("1 document to upload.") : t("{count} documents to upload.", { count: documentsToDo })) : t("Your advisor is working on this phase.") : previous ? t("Unlocks after {phase}.", { phase: t.dynamic(previous.name) }) : t("Unlocks after the previous phase.")}</small>}
              </div>
              <span className="journey-step-price">{phasePriceLine(phase, paymentData.payments, t)}</span>
              {action ? <a className={payment === "unpaid" ? "accent-button" : "primary-button"} href={action.href}>{action.label}</a> : null}
            </div>
          </li>;
        })}
      </ol>
    </> : <EmptyStateCard icon="journey" title={t("Your journey is not set up yet")} description={application ? t("Your advisor will set up your phases soon.") : t("Start an application to create your study journey.")} actionHref={application ? undefined : "/student/applications/new"} actionLabel={application ? undefined : t("Start an application")} />}
  </PortalLayout>;
}
