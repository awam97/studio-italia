"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useToast } from "../../components/toast-provider";

type RequestedDocument = { id: string; name: string };

export default function DocumentUploadForm({ applicationId, requests = [] }: { applicationId: string; requests?: RequestedDocument[] }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [requestId, setRequestId] = useState(requests[0]?.id ?? "");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("applicationId", applicationId);
    if (requestId) formData.append("documentId", requestId);
    try {
      const response = await fetch("/api/student/documents/upload", { method: "POST", body: formData });
      const body = (await response.json()) as { name?: string; error?: string };
      if (!response.ok) { showToast(body.error ?? "Upload failed. Please try again.", "error"); return; }
      showToast(`${body.name ?? file.name} uploaded and queued for review.`);
      setFile(null); setRequestId("");
      router.refresh();
    } catch {
      showToast("Upload failed. Check your connection and try again.", "error");
    } finally {
      setBusy(false);
    }
  }

  function selectFile(fileToSet: File | undefined) {
    if (!fileToSet) return;
    setFile(fileToSet);
  }

  return <form className="upload-form" onSubmit={upload}>{requests.length ? <label className="upload-request-select"><span>This file is for</span><select value={requestId} onChange={(event) => setRequestId(event.target.value)} disabled={busy}>{requests.map((request) => <option value={request.id} key={request.id}>Requested: {request.name}</option>)}<option value="">Another document</option></select></label> : null}<div className="dropzone" role="button" tabIndex={0} onClick={() => fileInputRef.current?.click()} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); fileInputRef.current?.click(); } }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); selectFile(event.dataTransfer.files?.[0]); }}><span className="dropzone-icon">↑</span><h3>Drop your file here</h3><p>{file ? file.name : "Click here to choose a file · PDF, JPG, PNG"}</p><input ref={fileInputRef} className="document-file-input" type="file" accept="application/pdf,image/jpeg,image/png" required={!file} onChange={(event) => selectFile(event.target.files?.[0])} /></div><button className="secondary-button" type="submit" disabled={busy || !file}>{busy ? "Uploading…" : "Upload file"}</button></form>;
}
