import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { getLocalUser, getStudentOverview } from "../../../lib/local-repository";
import { STUDY_TYPES } from "../../../lib/study-catalog";
import { requireSession } from "../../../lib/session";

export default async function StudentApplicationsPage() {
  const session = await requireSession("student");
  const [user, overview] = await Promise.all([getLocalUser(session.userId), getStudentOverview(session.userId)]);
  const name = user?.name ?? "Student";
  const applications = overview?.applications ?? [];
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Applications" applications={applications} applicationId={overview?.application?.id}><div className="portal-heading"><div><span className="portal-date">YOUR STUDY PLANS</span><h1>Applications</h1><p>Follow each study plan separately through its journey.</p></div><a className="primary-button" href="/student/applications/new">Start an application</a></div>{applications.length ? <div className="student-application-grid">{applications.map((application) => <article className="portal-card student-application-card" key={application.id}><div className="card-heading"><span className="phase-eyebrow">{application.status.replaceAll("_", " ")}</span><span className="status-pill">{application.progress}% complete</span></div><h2>{application.title}</h2><p>{application.university ?? "University pending"} · {application.country ?? "Country pending"}</p><dl><div><dt>Study type</dt><dd>{STUDY_TYPES.find((type) => type.value === application.studyType)?.label ?? "Not filled"}</dd></div><div><dt>Application date</dt><dd>{application.applicationDate ?? "Not filled"}</dd></div></dl><a className="secondary-button" href={`/student?applicationId=${encodeURIComponent(application.id)}`}>Open application →</a></article>)}</div> : <EmptyStateCard eyebrow="YOUR STUDY PLANS" title="No applications yet" description="Enter your study destination and submit your first application to start your journey." actionHref="/student/applications/new" actionLabel="Start an application" />}</PortalLayout>;
}
