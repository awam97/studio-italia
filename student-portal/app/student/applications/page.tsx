import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import Icon from "../../components/portal-icon";
import { getLocalUser, getStudentOverview } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { STUDY_TYPES } from "../../../lib/study-catalog";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";
import type { Translate } from "../../../lib/i18n/translate";

const statusChip = {
  DRAFT: { label: "Draft", tone: "grey" },
  IN_PROGRESS: { label: "In progress", tone: "orange" },
  COMPLETED: { label: "Completed", tone: "green" },
  PAUSED: { label: "Paused", tone: "grey" },
} as const;

function formatDate(t: Translate, value?: string) {
  if (!value) return undefined;
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? value : t.date(date, { dateStyle: "medium", timeZone: "UTC" });
}

export default async function StudentApplicationsPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const t = await getTranslator();
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [user, overview] = await Promise.all([getLocalUser(session.userId), getStudentOverview(session.userId, applicationId)]);
  const name = user?.name ?? t("Student");
  const applications = overview?.applications ?? [];
  const selectedId = overview?.application?.id;
  return <PortalLayout role="student" name={name} initials={initialsOf(name)} active="Applications" applications={applications} applicationId={selectedId}>
    <div className="portal-heading">
      <h1>{t("Applications")}{applications.length ? <span className="heading-count">{applications.length}</span> : null}</h1>
      {applications.length ? <a className="primary-button" href="/student/applications/new"><Icon name="plus" size={16} /><span>{t("New application")}</span></a> : null}
    </div>
    {applications.length ? <div className="application-card-grid">
      {applications.map((application) => {
        const known = statusChip[application.status as keyof typeof statusChip];
        const chip = known ? { label: t(known.label), tone: known.tone } : { label: application.status.replaceAll("_", " ").toLowerCase(), tone: "grey" };
        const typeLabel = STUDY_TYPES.find((item) => item.value === application.studyType)?.label;
        const type = typeLabel ? t.dynamic(typeLabel) : undefined;
        const selected = application.id === selectedId;
        return <article className={`portal-card application-card ${selected ? "is-selected" : ""}`} key={application.id}>
          <div className="application-card-chips"><span className={`chip chip-${chip.tone}`}>{chip.label}</span>{type ? <span className="chip chip-blue">{type}</span> : null}{selected ? <span className="application-card-selected"><Icon name="check" size={14} />{t("Selected")}</span> : null}</div>
          <h2>{application.title}</h2>
          <p>{application.university ?? t("University not chosen")} · {t.dynamic(application.country ?? "Italy")}</p>
          <div className="application-card-progress"><span>{application.currentPhase ? <>{t("Current phase:")} <strong>{t.dynamic(application.currentPhase)}</strong></> : application.status === "COMPLETED" ? t("All phases complete") : t("Waiting for your advisor")}</span><strong>{t.number(application.progress / 100, { style: "percent" })}</strong></div>
          <div className="progress-bar" role="progressbar" aria-valuenow={application.progress} aria-valuemin={0} aria-valuemax={100} aria-label={t("{name} progress", { name: application.title })}><i style={{ width: `${application.progress}%` }} /></div>
          <div className="application-card-footer"><span>{application.applicationDate ? t("Started {date}", { date: formatDate(t, application.applicationDate) ?? "" }) : ""}</span><a className="text-link" href={`/student?applicationId=${encodeURIComponent(application.id)}`}>{t("Open application")} <span className="rtl-flip" aria-hidden="true">→</span></a></div>
        </article>;
      })}
    </div> : <EmptyStateCard icon="applications" title={t("No applications yet")} description={t("Choose your university and type of study to start your first journey.")} actionHref="/student/applications/new" actionLabel={t("Start an application")} />}
  </PortalLayout>;
}
