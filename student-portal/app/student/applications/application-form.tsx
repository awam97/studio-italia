"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import StudyDetailsFields from "../../components/study-details-fields";
import { useToast } from "../../components/toast-provider";
import { isValidStudyDetails, STUDY_CATALOG, type StudyType } from "../../../lib/study-catalog";

type ApplicationDetails = { id?: string; country?: string; university?: string; applicationDate?: string; studyType?: string };

function romeDateToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());
}

export default function ApplicationForm({ application, onCancel }: { application?: ApplicationDetails; onCancel?: () => void }) {
  const router = useRouter();
  const { showToast } = useToast();
  const editing = Boolean(application?.id);
  const [title, setTitle] = useState("Italy study application");
  const [country, setCountry] = useState(application?.country ?? STUDY_CATALOG[0]?.country ?? "");
  const [university, setUniversity] = useState(application?.university ?? "");
  const [applicationDate, setApplicationDate] = useState(application?.applicationDate?.slice(0, 10) ?? romeDateToday());
  const [studyType, setStudyType] = useState(application?.studyType ?? "");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing && (title.trim().length < 2 || title.trim().length > 120)) { showToast("Give your application a name between 2 and 120 characters.", "error"); return; }
    if (!isValidStudyDetails({ country, university, applicationDate, studyType })) { showToast("Choose a university from the list and complete the country, application date, and study type.", "error"); return; }
    setBusy(true);
    try {
      const details = { country, university, applicationDate, studyType };
      const response = editing
        ? await fetch(`/api/student/applications/${encodeURIComponent(application!.id!)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(details) })
        : await fetch("/api/student/applications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: title.trim(), ...details }) });
      const body = (await response.json().catch(() => ({}))) as { error?: string; application?: { id: string } };
      if (!response.ok) { showToast(body.error ?? "Could not save your application.", "error"); return; }
      if (editing) {
        showToast("Application details saved.");
        onCancel?.();
        router.refresh();
      } else {
        showToast("Application created. Your advisor has been notified.");
        router.push(`/student?applicationId=${encodeURIComponent(body.application?.id ?? "")}`);
      }
    } catch {
      showToast("Could not save your application. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  return <form className="application-details-form" onSubmit={submit}>
    {editing ? null : <label><span>Application name</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} disabled={busy} required /></label>}
    <StudyDetailsFields country={country} university={university} applicationDate={applicationDate} studyType={studyType} disabled={busy} idPrefix={editing ? `application-${application!.id}` : "new-application"} onCountryChange={setCountry} onUniversityChange={setUniversity} onApplicationDateChange={setApplicationDate} onStudyTypeChange={(value: StudyType) => setStudyType(value)} />
    <div className="application-details-actions">
      <button className="primary-button" type="submit" disabled={busy}>{busy ? "Saving…" : editing ? "Save details" : "Create application"}</button>
      {onCancel ? <button className="secondary-button" type="button" onClick={onCancel} disabled={busy}>Cancel</button> : null}
    </div>
  </form>;
}
