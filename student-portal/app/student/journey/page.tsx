import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { getLocalUser, getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function JourneyPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [overview, profile] = await Promise.all([getStudentOverview(session.userId, applicationId), getLocalUser(session.userId)]);
  const name = overview?.student?.name ?? profile?.name ?? "Student";
  const phases = overview?.phases ?? [];
  const progress = overview?.application.progress ?? 0;
  const appHref = (path: string) => overview?.application ? `${path}?applicationId=${encodeURIComponent(overview.application.id)}` : path;
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="My journey" applications={overview?.applications} applicationId={overview?.application?.id}><div className="portal-heading"><div><span className="portal-date">APPLICATION OVERVIEW</span><h1>{overview?.application?.title ?? "My application journey"}</h1><p>Everything you need to study in Italy, in one clear path.</p></div><span className="status-pill attention">{progress}% complete</span></div>{phases.length ? <><article className="portal-card journey-overview-card"><div className="journey-line">{phases.map((phase) => { const completed = phase.status === "COMPLETED"; const current = phase.status === "CURRENT"; return <div className={`${completed ? "done " : ""}${current ? "current" : ""}`} key={phase.id}><i>{completed ? "✓" : phase.order}</i><b>{phase.name}</b><small>{completed ? "Complete" : current ? "In progress" : "Locked"}</small></div>; })}</div></article><section className="journey-phase-list">{phases.map((phase) => { const completed = phase.status === "COMPLETED"; const current = phase.status === "CURRENT"; return <article className="portal-card journey-phase" key={phase.id}><span className={`phase-number ${completed ? "complete" : ""} ${current ? "current" : ""}`}>{phase.order}</span><div><h2>{phase.name}</h2><p>{completed ? "Completed with your advisor." : current ? "Your next available application step." : "Unlocks after the previous phase is completed."}</p></div>{current ? <a className="primary-button" href={appHref(phase.name.toLowerCase().includes("document") ? "/student/documents" : "/student/payments")}>Open phase</a> : <span className={`phase-status ${completed ? "complete" : ""}`}>{completed ? "✓ Complete" : "Locked"}</span>}</article>; })}</section></> : <EmptyStateCard eyebrow="APPLICATION OVERVIEW" title="Your journey is not set up yet" description="Your advisor will create the application phases here before you begin." actionHref={appHref("/student/messages")} actionLabel="Message advisor" />}</PortalLayout>;
}
