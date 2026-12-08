"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "../../components/toast-provider";
import { useT } from "../../components/i18n-provider";
import { EDUCATION_LEVELS, LANGUAGE_CERTIFICATES, STUDY_HISTORY_COUNTRIES, UNIVERSITIES_BY_COUNTRY } from "../../../lib/study-history-catalog";

type Profile = { name: string; email: string; dateOfBirth?: string; city?: string; phone?: string };

export default function ApplicationForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const { showToast } = useToast();
  const t = useT();
  const [educationLevel, setEducationLevel] = useState("");
  const [studyCountry, setStudyCountry] = useState("");
  const [studyUniversity, setStudyUniversity] = useState("");
  const [customUniversity, setCustomUniversity] = useState("");
  const [fieldOfStudy, setFieldOfStudy] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [certificateType, setCertificateType] = useState("");
  const [certificateLevel, setCertificateLevel] = useState("");
  const [certificateDate, setCertificateDate] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const university = studyUniversity === "Other institution" ? customUniversity.trim() : studyUniversity;
    if (!educationLevel || !studyCountry || !university || !fieldOfStudy.trim() || !graduationYear) { showToast("Complete your previous studies information.", "error"); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/student/applications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ intake: true, previousStudies: JSON.stringify({ educationLevel, country: studyCountry, university, fieldOfStudy, graduationYear }), languageCertifications: JSON.stringify({ type: certificateType || "None", level: certificateLevel, date: certificateDate }) }) });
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
    <fieldset className="intake-fieldset"><legend>Previous studies</legend><div className="intake-input-grid"><label className="field-label"><span>Education level</span><select value={educationLevel} onChange={(event) => setEducationLevel(event.target.value)} required><option value="">Select level</option>{EDUCATION_LEVELS.map((item) => <option key={item}>{item}</option>)}</select></label><label className="field-label"><span>Country</span><select value={studyCountry} onChange={(event) => { setStudyCountry(event.target.value); setStudyUniversity(""); setCustomUniversity(""); }} required><option value="">Select country</option>{STUDY_HISTORY_COUNTRIES.map((item) => <option key={item}>{item}</option>)}</select></label><label className="field-label"><span>University or institution</span><select value={studyUniversity} onChange={(event) => setStudyUniversity(event.target.value)} disabled={!studyCountry} required><option value="">{studyCountry ? "Select institution" : "Select country first"}</option>{(UNIVERSITIES_BY_COUNTRY[studyCountry] ?? ["Other institution"]).map((item) => <option key={item}>{item}</option>)}</select></label>{studyUniversity === "Other institution" && <label className="field-label"><span>Institution name</span><input value={customUniversity} onChange={(event) => setCustomUniversity(event.target.value)} placeholder="Enter institution name" required /></label>}<label className="field-label"><span>Field of study</span><input value={fieldOfStudy} onChange={(event) => setFieldOfStudy(event.target.value)} placeholder="Computer science, business…" required /></label><label className="field-label"><span>Graduation year</span><input type="number" min="1950" max={new Date().getFullYear()} value={graduationYear} onChange={(event) => setGraduationYear(event.target.value)} required /></label></div></fieldset>
    <fieldset className="intake-fieldset"><legend>Language certifications</legend><div className="intake-input-grid"><label className="field-label"><span>Certificate type</span><select value={certificateType} onChange={(event) => setCertificateType(event.target.value)}><option value="">Select certificate</option>{LANGUAGE_CERTIFICATES.map((item) => <option key={item}>{item}</option>)}</select></label><label className="field-label"><span>Score or level</span><input value={certificateLevel} onChange={(event) => setCertificateLevel(event.target.value)} placeholder="IELTS 6.5, B2…" /></label><label className="field-label"><span>Issue date</span><input type="date" value={certificateDate} onChange={(event) => setCertificateDate(event.target.value)} /></label></div></fieldset>
    <div className="application-details-actions"><button className="primary-button" type="submit" disabled={busy}>{busy ? t("Saving…") : "Submit information"}</button><a className="secondary-button" href="/student/applications">{t("Cancel")}</a></div>
  </form>;
}
