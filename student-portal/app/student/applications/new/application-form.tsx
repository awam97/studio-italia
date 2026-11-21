"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import StudyDetailsFields from "../../../components/study-details-fields";
import { useToast } from "../../../components/toast-provider";
import type { StudyType } from "../../../../lib/study-catalog";

export default function ApplicationForm() {
  const router = useRouter();
  const { showToast } = useToast();
  const [country, setCountry] = useState("");
  const [university, setUniversity] = useState("");
  const [applicationDate, setApplicationDate] = useState("");
  const [studyType, setStudyType] = useState<StudyType | "">("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/student/applications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ country, university, applicationDate, studyType }) });
      const result = (await response.json()) as { application?: { id: string }; error?: string };
      if (!response.ok || !result.application?.id) { showToast(result.error ?? "Application could not be submitted.", "error"); return; }
      showToast("Application submitted. Your advisor has been notified.");
      router.push(`/student?applicationId=${encodeURIComponent(result.application.id)}`);
    } catch {
      showToast("Application could not be submitted. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return <section className="portal-card student-application-form-card"><div className="card-heading"><div><span className="phase-eyebrow">APPLICATION DETAILS</span><h2>Your study destination</h2></div></div><p className="application-form-intro">These details belong to this application. You can follow each submitted plan from the application switcher.</p><form className="student-application-form" onSubmit={submit}><StudyDetailsFields country={country} university={university} applicationDate={applicationDate} studyType={studyType} disabled={busy} idPrefix="new-application" onCountryChange={setCountry} onUniversityChange={setUniversity} onApplicationDateChange={setApplicationDate} onStudyTypeChange={setStudyType} /><div className="application-form-actions"><a className="secondary-button" href="/student/applications">Cancel</a><button className="primary-button" type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit application"}</button></div></form></section>;
}
