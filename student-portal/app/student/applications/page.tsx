import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import Icon from "../../components/portal-icon";
import { getLocalUser, getStudentOverview } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { STUDY_TYPES } from "../../../lib/study-catalog";
import { requireSession } from "../../../lib/session";

const statusChip: Record<string, { label: string; tone: string }> = {
  DRAFT: { label: "Draft", tone: "grey" },
  IN_PROGRESS: { label: "In progress", tone: "orange" },
  COMPLETED: { label: "Completed", tone: "green" },
  PAUSED: { label: "Paused", tone: "grey" },
};

function formatDate(value?: string) {
  if (!value) return undefined;
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

export default async function StudentApplicationsPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [user, overview] = await Promise.all([getLocalUser(session.userId), getStudentOverview(session.userId, applicationId)]);
  const name = user?.name ?? "Student";
  const applications = overview?.applications ?? [];
  const selectedId = overview?.application?.id;
  return <PortalLayout role="student" name={name} initials={initialsOf(name)} active="Applications" applications={applications} applicationId={selectedId}>
    <div className="portal-heading">
      <div><h1>Applications</h1><p>{applications.length ? `${applications.length} application${applications.length === 1 ? "" : "s"} · each has its own journey, documents and payments.` : "Each application has its own journey, documents and payments."}</p></div>
      <a className="primary-button" href="/student/applications/new"><Icon name="plus" size={16} />Start an application</a>
    </div>
    {applications.length ? <div className="application-card-grid">
      {applications.map((application) => {
        const chip = statusChip[application.status] ?? { label: application.status.replaceAll("_", " ").toLowerCase(), tone: "grey" };
        const type = STUDY_TYPES.find((item) => item.value === application.studyType)?.label;
        const selected = application.id === selectedId;
        return <article className={`portal-card application-card ${selected ? "is-selected" : ""}`} key={application.id}>
          <div className="application-card-chips"><span className={`chip chip-${chip.tone}`}>{chip.label}</span>{type ? <span className="chip chip-blue">{type}</span> : null}{selected ? <span className="application-card-selected"><Icon name="check" size={14} />Selected</span> : null}</div>
          <h2>{application.title}</h2>
          <p>{application.university ?? "University not chosen"} · {application.country ?? "Italy"}</p>
          <div className="application-card-progress"><span>{application.currentPhase ? <>Current phase: <strong>{application.currentPhase}</strong></> : application.status === "COMPLETED" ? "All phases complete" : "Waiting for your advisor"}</span><strong>{application.progress}%</strong></div>
          <div className="progress-bar" role="progressbar" aria-valuenow={application.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`${application.title} progress`}><i style={{ width: `${application.progress}%` }} /></div>
          <div className="application-card-footer"><span>{formatDate(application.applicationDate) ? `Started ${formatDate(application.applicationDate)}` : ""}</span><a className="text-link" href={`/student?applicationId=${encodeURIComponent(application.id)}`}>Open application →</a></div>
        </article>;
      })}
      <a className="application-card-new" href="/student/applications/new"><span><Icon name="plus" size={20} /></span><strong>Start another application</strong><small>Pick a study type and a university.</small></a>
    </div> : <EmptyStateCard icon="applications" title="No applications yet" description="Choose your university and type of study to start your first journey." actionHref="/student/applications/new" actionLabel="Start an application" />}
  </PortalLayout>;
}
