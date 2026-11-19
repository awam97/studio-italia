"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ProfilePhotoForm({ initials, name, hasPhoto }: { initials: string; name: string; hasPhoto: boolean }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(hasPhoto ? "/api/profile/avatar" : "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function chooseFile(selected: File | undefined) {
    if (!selected) return;
    if (selected.size > 2 * 1024 * 1024) { setMessage("The profile photo must be smaller than 2 MB."); return; }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
    setMessage("");
  }

  async function savePhoto(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) { setMessage("Choose a photo first."); return; }
    setBusy(true);
    setMessage("");
    const form = new FormData();
    form.append("file", file);
    try {
      const response = await fetch("/api/profile/avatar", { method: "POST", body: form });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) { setMessage(payload.error ?? "Could not update your profile photo."); return; }
      setFile(null);
      setPreview(`/api/profile/avatar?updated=${Date.now()}`);
      setMessage("Profile photo updated.");
      router.refresh();
    } catch {
      setMessage("Could not update your profile photo. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="profile-photo-form" onSubmit={savePhoto}>
    <div className="profile-photo-preview">{preview ? <img src={preview} alt={`${name} profile`} /> : <span className="avatar profile-avatar">{initials}</span>}</div>
    <div className="profile-photo-controls">
      <div className="profile-photo-actions"><label className="secondary-button profile-photo-choose">Choose photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => chooseFile(event.target.files?.[0])} /></label><button className="primary-button" type="submit" disabled={busy || !file}>{busy ? "Saving…" : "Save photo"}</button></div>
      <small>JPG, PNG, or WebP · maximum 2 MB</small>
      {message ? <span className="profile-photo-feedback" role="status">{message}</span> : null}
    </div>
  </form>;
}
