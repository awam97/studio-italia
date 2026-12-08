"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "../../components/toast-provider";
import { useT } from "../../components/i18n-provider";

type Profile = { name: string; email: string; dateOfBirth?: string; city?: string; phone?: string };

export default function ApplicationForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const { showToast } = useToast();
  const t = useT();
  const [previousStudies, setPreviousStudies] = useState("");
  const [languageCertifications, setLanguageCertifications] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (previousStudies.trim().length < 2) { showToast("Please describe your previous studies.", "error"); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/student/applications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ intake: true, previousStudies, languageCertifications }) });
      const body = (await response.json().catch(() => ({}))) as { error?: string; application?: { id: string } };
      if (!response.ok) { showToast(body.error ?? "Could not save your application.", "error"); return; }
      showToast("Your information was submitted to your advisor.");
      router.push(`/student?applicationId=${encodeURIComponent(body.application?.id ?? "")}`);
    } catch { showToast("Could not save your application. Check your connection and try again.", "error"); }
    finally { setBusy(false); }
  }

  return <form className="application-details-form" onSubmit={submit}>
    <div className="card-heading"><div><span className="phase-eyebrow">STUDENT INTAKE</span><h2>About you</h2><p>Confirm your general information and tell your advisor about your background.</p></div></div>
    <div className="profile-form-grid intake-profile-fields">
      <label><span>Name</span><input value={profile.name} readOnly /></label>
      <label><span>Email</span><input value={profile.email} readOnly /></label>
      <label><span>Date of birth</span><input value={profile.dateOfBirth ?? "Not provided"} readOnly /></label>
      <label><span>City</span><input value={profile.city ?? "Not provided"} readOnly /></label>
      <label><span>Phone</span><input value={profile.phone ?? "Not provided"} readOnly /></label>
    </div>
    <label className="field-label"><span>Previous studies and qualifications</span><textarea value={previousStudies} onChange={(event) => setPreviousStudies(event.target.value)} maxLength={5000} rows={7} placeholder="Tell us about your last degree, institution, field of study, graduation year, and any relevant qualifications." required /></label>
    <label className="field-label"><span>Language certifications</span><textarea value={languageCertifications} onChange={(event) => setLanguageCertifications(event.target.value)} maxLength={3000} rows={5} placeholder="For example: IELTS 6.5, TOEFL 90, Cambridge, Italian certificate, or not yet certified." /></label>
    <div className="application-details-actions"><button className="primary-button" type="submit" disabled={busy}>{busy ? t("Saving…") : "Submit information"}</button><a className="secondary-button" href="/student/applications">{t("Cancel")}</a></div>
  </form>;
}
