import { STUDY_TYPES } from "../../lib/study-catalog";

type ApplicationDetails = {
  country?: string;
  university?: string;
  programme?: string;
  applicationDate?: string;
  studyType?: string;
};

function studyTypeLabel(value?: string) {
  return STUDY_TYPES.find((type) => type.value === value)?.label ?? value ?? "Not filled";
}

function formatDate(value?: string) {
  if (!value) return "Not filled";
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

export default function ApplicationDetailsCard({ application, action, compact = false }: { application: ApplicationDetails; action?: React.ReactNode; compact?: boolean }) {
  if (compact) {
    // One line: the university, with study type, country and date as quiet metadata.
    const meta = [application.programme ?? studyTypeLabel(application.studyType), application.country, application.applicationDate ? `applied ${formatDate(application.applicationDate)}` : undefined].filter(Boolean).join(" · ");
    return <article className="portal-card destination-strip"><span className="destination-strip-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 10l10-6 10 6-10 6zM6 12v5c3 2 9 2 12 0v-5" /></svg></span><p><strong>{application.university ?? "University not chosen yet"}</strong><small>{meta}</small></p>{action}</article>;
  }
  return <article className="portal-card application-details-card"><div className="card-heading"><h2>Study destination</h2>{action}</div><dl className="application-details-grid"><div><dt>Country</dt><dd>{application.country ?? "Not filled"}</dd></div><div><dt>University</dt><dd>{application.university ?? "Not filled"}</dd></div>{application.programme ? <div><dt>Programme</dt><dd>{application.programme}</dd></div> : null}<div><dt>Date of application</dt><dd>{formatDate(application.applicationDate)}</dd></div><div><dt>Type of study</dt><dd>{studyTypeLabel(application.studyType)}</dd></div></dl></article>;
}
