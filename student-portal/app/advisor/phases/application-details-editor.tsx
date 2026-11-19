"use client";

import { useState } from "react";
import StudyDetailsFields from "../../components/study-details-fields";
import { useToast } from "../../components/toast-provider";
import { isValidStudyDetails, type StudyType } from "../../../lib/study-catalog";

type ApplicationDetails = { id: string; country?: string; university?: string; applicationDate?: string; studyType?: string };

export default function ApplicationDetailsEditor({ application }: { application: ApplicationDetails }) {
  const { showToast } = useToast();
  const [country, setCountry] = useState(application.country ?? "");
  const [university, setUniversity] = useState(application.university ?? "");
  const [applicationDate, setApplicationDate] = useState(application.applicationDate ?? "");
  const [studyType, setStudyType] = useState(application.studyType ?? "");
  const [busy, setBusy] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidStudyDetails({ country, university, applicationDate, studyType })) { showToast("Complete the country, university, application date, and study type.", "error"); return; }
    setBusy(true);
    try {
      const response = await fetch(`/api/advisor/applications/${application.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ country, university, applicationDate, studyType }) });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) { showToast(body.error ?? "Could not save application details.", "error"); return; }
      showToast("Application details saved.");
    } catch {
      showToast("Could not save application details. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return <section className="portal-card application-details-editor"><div className="card-heading"><div><span className="phase-eyebrow">STUDY DESTINATION</span><h2>Application details</h2><p className="phase-editor-subtitle">These details belong to this application only.</p></div></div><form className="application-details-form" onSubmit={save}><StudyDetailsFields country={country} university={university} applicationDate={applicationDate} studyType={studyType} disabled={busy} idPrefix={`application-${application.id}`} onCountryChange={setCountry} onUniversityChange={setUniversity} onApplicationDateChange={setApplicationDate} onStudyTypeChange={(value: StudyType) => setStudyType(value)} /><button className="secondary-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save details"}</button></form></section>;
}
