"use client";

import { useState } from "react";

export default function DocumentUploadForm() {
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setMessage("");
    const formData = new FormData();
    formData.append("file", file);
    try {
      const response = await fetch("/api/student/documents/upload", { method: "POST", body: formData });
      const body = (await response.json()) as { name?: string; error?: string };
      setMessage(response.ok ? `${body.name ?? file.name} uploaded and queued for review.` : body.error ?? "Upload failed. Please try again.");
      if (response.ok) { setFile(null); event.currentTarget.reset(); }
    } catch {
      setMessage("Upload failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="dropzone" onSubmit={upload}><span className="dropzone-icon">↑</span><h3>Drop your file here</h3><p>or choose a file from your device · PDF, JPG, PNG</p><input className="document-file-input" type="file" accept="application/pdf,image/jpeg,image/png" required onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><button className="secondary-button" type="submit" disabled={busy}>{busy ? "Uploading…" : "Upload file"}</button>{message ? <small className="upload-feedback" role="status">{message}</small> : null}</form>;
}
