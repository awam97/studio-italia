import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import PhaseEditor from "./phase-editor";
import ApplicationDetailsEditor from "./application-details-editor";
import { getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function AdvisorPhasesPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("advisor_admin");
  const params = await searchParams;
  const requestedApplicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [workspace, user] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  const applications = workspace.students.map((item) => ({ id: item.application.id, title: item.application.title, studentName: item.student.name, studentEmail: item.student.email, country: item.application.country, university: item.application.university, applicationDate: item.application.applicationDate, studyType: item.application.studyType, progress: item.application.progress, phases: item.phases.slice().sort((left, right) => left.order - right.order) }));
  const selected = applications.find((application) => application.id === requestedApplicationId) ?? applications[0];
  const activeStudents = new Set(applications.map((application) => application.studentEmail)).size;
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Phases" counts={{ Students: activeStudents }}><div className="portal-heading"><div><span className="portal-date">APPLICATION CONFIGURATION</span><h1>Phases and pricing</h1><p>Configure the standard phases, academic details, and price for each application.</p></div><span className="status-pill">{applications.length} application{applications.length === 1 ? "" : "s"}</span></div>{applications.length && selected ? <div className="phase-management-layout"><section className="portal-card phase-application-card"><div className="card-heading"><div><span className="phase-eyebrow">ASSIGNED APPLICATIONS</span><h2>Choose a journey</h2></div></div><div className="phase-application-list">{applications.map((application) => <a className={`phase-application-link ${application.id === selected.id ? "active" : ""}`} href={`/advisor/phases?applicationId=${encodeURIComponent(application.id)}`} key={application.id}><span className="avatar small-avatar">{application.studentName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span><span><strong>{application.studentName}</strong><small>{application.title}</small><em>{application.progress}% complete</em></span></a>)}</div></section><div className="phase-management-editor-column"><ApplicationDetailsEditor application={{ id: selected.id, country: selected.country, university: selected.university, applicationDate: selected.applicationDate, studyType: selected.studyType }} /><PhaseEditor key={selected.id} application={{ id: selected.id, title: selected.title, studentName: selected.studentName }} phases={selected.phases} /></div></div> : <EmptyStateCard eyebrow="APPLICATION CONFIGURATION" title="No applications to configure" description="Create a student application first. Its phases and pricing will appear here for management." actionHref="/advisor/students" actionLabel="Set up an application" />}</PortalLayout>;
}
