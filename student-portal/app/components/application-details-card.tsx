import { STUDY_TYPES } from "../../lib/study-catalog";

type ApplicationDetails = {
  country?: string;
  university?: string;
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

export default function ApplicationDetailsCard({ application, action }: { application: ApplicationDetails; action?: React.ReactNode }) {
  return <article className="portal-card application-details-card"><div className="card-heading"><div><span className="phase-eyebrow">APPLICATION DETAILS</span><h2>Study destination</h2></div>{action}</div><dl className="application-details-grid"><div><dt>Country</dt><dd>{application.country ?? "Not filled"}</dd></div><div><dt>University</dt><dd>{application.university ?? "Not filled"}</dd></div><div><dt>Date of application</dt><dd>{formatDate(application.applicationDate)}</dd></div><div><dt>Type of study</dt><dd>{studyTypeLabel(application.studyType)}</dd></div></dl></article>;
}
