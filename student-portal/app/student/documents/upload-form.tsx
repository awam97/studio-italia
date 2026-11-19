"use client";

import { useRef, useState } from "react";

export default function DocumentUploadForm({ applicationId }: { applicationId: string }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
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
    formData.append("applicationId", applicationId);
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

  function selectFile(fileToSet: File | undefined) {
    if (!fileToSet) return;
    setFile(fileToSet);
    setMessage("");
  }

  return <form className="upload-form" onSubmit={upload}><div className="dropzone" role="button" tabIndex={0} onClick={() => fileInputRef.current?.click()} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); fileInputRef.current?.click(); } }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); selectFile(event.dataTransfer.files?.[0]); }}><span className="dropzone-icon">↑</span><h3>Drop your file here</h3><p>{file ? file.name : "Click here to choose a file · PDF, JPG, PNG"}</p><input ref={fileInputRef} className="document-file-input" type="file" accept="application/pdf,image/jpeg,image/png" required={!file} onChange={(event) => selectFile(event.target.files?.[0])} /></div><button className="secondary-button" type="submit" disabled={busy || !file}>{busy ? "Uploading…" : "Upload file"}</button>{message ? <small className="upload-feedback" role="status">{message}</small> : null}</form>;
}
