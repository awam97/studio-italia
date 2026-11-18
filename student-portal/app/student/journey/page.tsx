import PortalLayout from "../../components/portal-layout";
import { getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

const fallbackPhases = [{ id: "1", name: "Profile and eligibility", order: 1, status: "COMPLETED" as const, priceCents: 0 }, { id: "2", name: "University selection", order: 2, status: "COMPLETED" as const, priceCents: 0 }, { id: "3", name: "Document preparation", order: 3, status: "CURRENT" as const, priceCents: 0 }, { id: "4", name: "Visa application", order: 4, status: "LOCKED" as const, priceCents: 0 }];

export default async function JourneyPage() {
  const session = await requireSession("student");
  const overview = await getStudentOverview(session.userId);
  const name = overview?.student?.name ?? "Student";
  const phases = overview?.phases?.length ? overview.phases : fallbackPhases;
  const progress = overview?.application.progress ?? 0;
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="My journey"><div className="portal-heading"><div><span className="portal-date">APPLICATION OVERVIEW</span><h1>My application journey</h1><p>Everything you need to study in Italy, in one clear path.</p></div><span className="status-pill attention">{progress}% complete</span></div><article className="portal-card journey-overview-card"><div className="journey-line">{phases.map((phase) => { const completed = phase.status === "COMPLETED"; const current = phase.status === "CURRENT"; return <div className={`${completed ? "done " : ""}${current ? "current" : ""}`} key={phase.id}><i>{completed ? "✓" : phase.order}</i><b>{phase.name}</b><small>{completed ? "Complete" : current ? "In progress" : "Locked"}</small></div>; })}</div></article><section className="journey-phase-list">{phases.map((phase) => { const completed = phase.status === "COMPLETED"; const current = phase.status === "CURRENT"; return <article className="portal-card journey-phase" key={phase.id}><span className={`phase-number ${completed ? "complete" : ""} ${current ? "current" : ""}`}>{phase.order}</span><div><h2>{phase.name}</h2><p>{completed ? "Completed with your advisor." : current ? "Your next available application step." : "Unlocks after the previous phase is completed."}</p></div>{current ? <a className="primary-button" href={phase.name.toLowerCase().includes("document") ? "/student/documents" : "/student/payments"}>Open phase</a> : <span className={`phase-status ${completed ? "complete" : ""}`}>{completed ? "✓ Complete" : "Locked"}</span>}</article>; })}</section></PortalLayout>;
}
