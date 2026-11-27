"use client";

import { STUDY_TYPES } from "../../lib/study-catalog";
import type { Translate } from "../../lib/i18n/translate";
import { useT } from "./i18n-provider";

type ApplicationDetails = {
  country?: string;
  university?: string;
  programme?: string;
  applicationDate?: string;
  studyType?: string;
};

function studyTypeLabel(t: Translate, value?: string) {
  const label = STUDY_TYPES.find((type) => type.value === value)?.label;
  return label ? t.dynamic(label) : value ?? t("Not filled");
}

function formatDate(t: Translate, value?: string) {
  if (!value) return t("Not filled");
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? value : t.date(date, { dateStyle: "medium", timeZone: "UTC" });
}

export default function ApplicationDetailsCard({ application, action, compact = false }: { application: ApplicationDetails; action?: React.ReactNode; compact?: boolean }) {
  const t = useT();
  if (compact) {
    // One line: the university, with study type, country and date as quiet metadata.
    const meta = [application.programme ?? studyTypeLabel(t, application.studyType), application.country ? t.dynamic(application.country) : undefined, application.applicationDate ? t("applied {date}", { date: formatDate(t, application.applicationDate) }) : undefined].filter(Boolean).join(" · ");
    return <article className="portal-card destination-strip"><span className="destination-strip-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 10l10-6 10 6-10 6zM6 12v5c3 2 9 2 12 0v-5" /></svg></span><p><strong>{application.university ?? t("University not chosen yet")}</strong><small>{meta}</small></p>{action}</article>;
  }
  return <article className="portal-card application-details-card"><div className="card-heading"><h2>{t("Study destination")}</h2>{action}</div><dl className="application-details-grid"><div><dt>{t("Country")}</dt><dd>{application.country ? t.dynamic(application.country) : t("Not filled")}</dd></div><div><dt>{t("University")}</dt><dd>{application.university ?? t("Not filled")}</dd></div>{application.programme ? <div><dt>{t("Programme")}</dt><dd>{application.programme}</dd></div> : null}<div><dt>{t("Date of application")}</dt><dd>{formatDate(t, application.applicationDate)}</dd></div><div><dt>{t("Type of study")}</dt><dd>{studyTypeLabel(t, application.studyType)}</dd></div></dl></article>;
}
