"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../components/toast-provider";
import { useT } from "../components/i18n-provider";

export default function ProfilePhotoForm({ initials, name, hasPhoto }: { initials: string; name: string; hasPhoto: boolean }) {
  const router = useRouter();
  const { showToast } = useToast();
  const t = useT();
  const [preview, setPreview] = useState(hasPhoto ? "/api/profile/avatar" : "");
  const [busy, setBusy] = useState(false);

  async function uploadPhoto(selected: File) {
    setBusy(true);
    const form = new FormData();
    form.append("file", selected);
    try {
      const response = await fetch("/api/profile/avatar", { method: "POST", body: form });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) { showToast(payload.error ?? t("Could not update your profile photo."), "error"); return; }
      setPreview(`/api/profile/avatar?updated=${Date.now()}`);
      showToast(t("Profile photo updated."));
      router.refresh();
    } catch {
      showToast(t("Could not update your profile photo. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  }

  function chooseFile(selected: File | undefined) {
    if (!selected) return;
    if (selected.size > 2 * 1024 * 1024) { showToast(t("The profile photo must be smaller than 2 MB."), "error"); return; }
    setPreview(URL.createObjectURL(selected));
    void uploadPhoto(selected);
  }

  return <div className="profile-photo-form">
    <label className={`profile-photo-picker ${busy ? "is-busy" : ""}`} title={t("Change profile photo")}>
      <span className="profile-photo-preview">{preview ? <img src={preview} alt={t("{name} profile", { name })} /> : <span className="avatar profile-avatar">{initials}</span>}</span>
      <span className="profile-photo-overlay" aria-hidden="true">{busy ? "…" : t("Change")}</span>
      <input type="file" accept="image/jpeg,image/png,image/webp" aria-label={t("Change profile photo")} disabled={busy} onChange={(event) => { chooseFile(event.target.files?.[0]); event.currentTarget.value = ""; }} />
    </label>
    <div className="profile-photo-controls" aria-live="polite" />
  </div>;
}
