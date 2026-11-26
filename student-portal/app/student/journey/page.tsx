import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import Icon from "../../components/portal-icon";
import { getLocalUser, getStudentOverview, getStudentPayments } from "../../../lib/local-repository";
import { initialsOf, phasePaymentState, phasePriceLine } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";

export default async function JourneyPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [overview, profile, paymentData] = await Promise.all([getStudentOverview(session.userId, applicationId), getLocalUser(session.userId), getStudentPayments(session.userId, applicationId)]);
  const name = overview?.student?.name ?? profile?.name ?? "Student";
  const phases = overview?.phases ?? [];
  const application = overview?.application;
  const progress = application?.progress ?? 0;
  const completed = phases.filter((phase) => phase.status === "COMPLETED").length;
  const documentsToDo = (overview?.documents ?? []).filter((document) => document.status === "REQUIRED" || document.status === "REJECTED").length;
  const appHref = (path: string) => application ? `${path}?applicationId=${encodeURIComponent(application.id)}` : path;

  return <PortalLayout role="student" name={name} initials={initialsOf(name)} active="My journey" applications={overview?.applications} applicationId={application?.id}>
    <div className="portal-heading"><div><h1>My journey</h1><p>{application ? `${application.title}${application.university ? ` · ${application.university}` : ""}` : "Everything you need to study in Italy, in one clear path."}</p></div></div>
    {application && phases.length ? <>
      <section className="portal-card journey-progress-card">
        <div className="journey-progress-heading"><strong>{application.title}</strong><span><strong>{completed} of {phases.length}</strong> phases complete · {progress}%</span></div>
        <div className="progress-bar" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Journey progress"><i style={{ width: `${progress}%` }} /></div>
      </section>
      <ol className="journey-timeline">
        {phases.map((phase, index) => {
          const isCompleted = phase.status === "COMPLETED";
          const isCurrent = phase.status === "CURRENT";
          const payment = phasePaymentState(phase, paymentData.payments);
          const previous = phases[index - 1];
          const action = isCurrent ? payment === "unpaid" || payment === "processing" ? { label: payment === "processing" ? "View payment" : "Pay", href: appHref("/student/payments") } : documentsToDo ? { label: "Upload documents", href: appHref("/student/documents") } : { label: "Message advisor", href: appHref("/student/messages") } : null;
          return <li className={`journey-step is-${phase.status.toLowerCase()}`} key={phase.id}>
            <div className="journey-step-marker"><span>{isCompleted ? <Icon name="check" size={16} strokeWidth={2.4} /> : isCurrent ? phase.order : <Icon name="lock" size={14} />}</span><i aria-hidden="true" /></div>
            <div className="portal-card journey-step-card">
              <div className="journey-step-text">
                <div className="journey-step-title"><strong>{phase.name}</strong><span className={`chip ${isCompleted ? "chip-green" : isCurrent ? "chip-orange" : "chip-grey"}`}>{isCompleted ? "Completed" : isCurrent ? "In progress" : "Locked"}</span></div>
                <small>{isCompleted ? "Completed with your advisor." : isCurrent ? payment === "unpaid" ? "Pay for this phase so your advisor can start." : payment === "processing" ? "Your payment is being confirmed." : documentsToDo ? `${documentsToDo} document${documentsToDo === 1 ? "" : "s"} to upload.` : "Your advisor is working on this phase." : `Unlocks when ${previous?.name ?? "the previous phase"} is complete.`}</small>
              </div>
              <span className="journey-step-price">{phasePriceLine(phase, paymentData.payments)}</span>
              {action ? <a className={payment === "unpaid" ? "accent-button" : "primary-button"} href={action.href}>{action.label}</a> : null}
            </div>
          </li>;
        })}
      </ol>
    </> : <EmptyStateCard icon="journey" title="Your journey is not set up yet" description={application ? "Your advisor will set up your phases soon." : "Start an application to create your study journey."} actionHref={application ? undefined : "/student/applications/new"} actionLabel={application ? undefined : "Start an application"} />}
  </PortalLayout>;
}
