"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import StudyDetailsFields from "../../components/study-details-fields";
import { useToast } from "../../components/toast-provider";
import { useT } from "../../components/i18n-provider";
import { isValidStudyDetails, STUDY_CATALOG, STUDY_TYPES, type StudyType } from "../../../lib/study-catalog";

type ApplicationDetails = { id?: string; country?: string; university?: string; programme?: string; applicationDate?: string; studyType?: string };

function romeDateToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());
}

export default function ApplicationForm({ application, onCancel, initialUniversity, initialStudyType, initialTitle, initialProgramme }: { application?: ApplicationDetails; onCancel?: () => void; initialUniversity?: string; initialStudyType?: StudyType; initialTitle?: string; initialProgramme?: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const t = useT();
  const editing = Boolean(application?.id);
  const [customTitle, setCustomTitle] = useState<string | null>(initialTitle ?? null);
  const [country, setCountry] = useState(application?.country ?? STUDY_CATALOG[0]?.country ?? "");
  const [university, setUniversity] = useState(application?.university ?? initialUniversity ?? "");
  const [programme, setProgramme] = useState(application?.programme ?? initialProgramme ?? "");
  const [applicationDate, setApplicationDate] = useState(application?.applicationDate?.slice(0, 10) ?? romeDateToday());
  const [studyType, setStudyType] = useState(application?.studyType ?? initialStudyType ?? "");
  const [busy, setBusy] = useState(false);
  const typeName = STUDY_TYPES.find((type) => type.value === studyType)?.label;
  const typeLabel = typeName ? t.dynamic(typeName) : undefined;
  const suggestedTitle = programme && university ? t("{programme} at {university}", { programme, university }) : typeLabel && university ? t("{programme} at {university}", { programme: typeLabel, university }) : typeLabel ? t("{type} in Italy", { type: typeLabel }) : t("Italy study application");
  const title = customTitle ?? suggestedTitle.slice(0, 120);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing && (title.trim().length < 2 || title.trim().length > 120)) { showToast(t("Give your application a name between 2 and 120 characters."), "error"); return; }
    if (!isValidStudyDetails({ country, university, applicationDate, studyType })) { showToast(t("Choose a university from the list and complete the country, application date, and study type."), "error"); return; }
    setBusy(true);
    try {
      const details = { country, university, applicationDate, studyType, programme: programme && studyType !== "COURSE" && studyType !== "PHD" ? programme : undefined };
      const response = editing
        ? await fetch(`/api/student/applications/${encodeURIComponent(application!.id!)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(details) })
        : await fetch("/api/student/applications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: title.trim(), ...details }) });
      const body = (await response.json().catch(() => ({}))) as { error?: string; application?: { id: string } };
      if (!response.ok) { showToast(body.error ? t.dynamic(body.error) : t("Could not save your application."), "error"); return; }
      if (editing) {
        showToast(t("Application details saved."));
        onCancel?.();
        router.refresh();
      } else {
        showToast(t("Application created. Your advisor has been notified."));
        router.push(`/student?applicationId=${encodeURIComponent(body.application?.id ?? "")}`);
      }
    } catch {
      showToast(t("Could not save your application. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  }

  return <form className="application-details-form" onSubmit={submit}>
    <StudyDetailsFields country={country} university={university} applicationDate={applicationDate} studyType={studyType} disabled={busy} idPrefix={editing ? `application-${application!.id}` : "new-application"} programme={programme} onCountryChange={setCountry} onUniversityChange={(value) => { setUniversity(value); if (value !== university) setProgramme(""); }} onApplicationDateChange={setApplicationDate} onStudyTypeChange={(value: StudyType) => { setStudyType(value); if (value !== studyType) setProgramme(""); }} onProgrammeChange={(value, option) => { setProgramme(value); if (option) setStudyType(option.level === "BACHELOR" ? "BACHELOR" : "MASTER"); }}>
      {editing ? null : <label className="field-label"><span>{t("Application name")}</span><input type="text" value={title} onChange={(event) => setCustomTitle(event.target.value)} maxLength={120} disabled={busy} required /><small className="field-hint">{customTitle === null || customTitle === initialTitle ? t("Filled in for you. Change it if you like.") : t("Your own name for this application.")}</small></label>}
    </StudyDetailsFields>
    <div className="application-details-actions">
      <button className="primary-button" type="submit" disabled={busy}>{busy ? t("Saving…") : editing ? t("Save") : t("Create application")}</button>
      {onCancel ? <button className="secondary-button" type="button" onClick={onCancel} disabled={busy}>{t("Cancel")}</button> : <a className="secondary-button" href="/student/applications">{t("Cancel")}</a>}
    </div>
  </form>;
}
