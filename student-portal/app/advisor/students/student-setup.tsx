"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "../../components/toast-provider";
import StudyDetailsFields from "../../components/study-details-fields";
import { isValidStudyDetails, STUDY_CATALOG, type StudyType } from "../../../lib/study-catalog";

type StudentCandidate = { id: string; name: string; email: string };

function romeDateToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());
}

export default function StudentSetup({ candidates }: { candidates: StudentCandidate[] }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [studentId, setStudentId] = useState("");
  const [title, setTitle] = useState("Italy study application");
  const [price, setPrice] = useState("0");
  const [country, setCountry] = useState<string>(STUDY_CATALOG[0]?.country ?? "");
  const [university, setUniversity] = useState("");
  const [applicationDate, setApplicationDate] = useState(romeDateToday());
  const [studyType, setStudyType] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  if (!candidates.length) return null;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    const euros = Number(price.replace(",", "."));
    if (!studentId) { setFeedback({ kind: "error", text: "Choose a student account." }); return; }
    if (!isValidStudyDetails({ country, university, applicationDate, studyType })) { setFeedback({ kind: "error", text: "Complete the country, university, application date, and study type." }); return; }
    if (!Number.isFinite(euros) || euros < 0 || euros > 100_000) { setFeedback({ kind: "error", text: "Enter a valid price between €0 and €100,000." }); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/advisor/students", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ studentId, title: title.trim(), currentPhasePriceCents: Math.round(euros * 100), country, university, applicationDate, studyType }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) { const errorMessage = typeof body.error === "string" ? body.error : "Could not create the application."; showToast(errorMessage, "error"); return; }
      showToast("Application created. The student can now complete their profile.");
      setStudentId("");
      setTitle("Italy study application");
      setPrice("0");
      setCountry(STUDY_CATALOG[0]?.country ?? "");
      setUniversity("");
      setApplicationDate(romeDateToday());
      setStudyType("");
      router.refresh();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not create the application.", "error");
    } finally {
      setBusy(false);
    }
  }

  return <section className="portal-card student-setup-card"><div className="card-heading"><div><span className="phase-eyebrow">NEW APPLICATION</span><h2>Set up a student journey</h2><p>Create another application and record its academic destination details.</p></div></div><form className="student-setup-form" onSubmit={submit}><label><span>Student account</span><select value={studentId} onChange={(event) => setStudentId(event.target.value)} disabled={busy} required><option value="">Choose a student…</option>{candidates.map((candidate) => <option value={candidate.id} key={candidate.id}>{candidate.name} · {candidate.email}</option>)}</select></label><label><span>Application name</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} disabled={busy} required /></label><StudyDetailsFields country={country} university={university} applicationDate={applicationDate} studyType={studyType} disabled={busy} idPrefix="new-application" onCountryChange={setCountry} onUniversityChange={setUniversity} onApplicationDateChange={setApplicationDate} onStudyTypeChange={(value: StudyType) => setStudyType(value)} /><label><span>First phase price</span><div className="student-setup-price"><input type="number" min="0" max="100000" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} disabled={busy} inputMode="decimal" /><small>EUR</small></div></label><button className="primary-button" type="submit" disabled={busy}>{busy ? "Creating…" : "Create application"}</button></form>{feedback ? <p className={`student-setup-feedback ${feedback.kind === "error" ? "error" : ""}`} role={feedback.kind === "error" ? "alert" : "status"}>{feedback.text}</p> : null}</section>;
}
