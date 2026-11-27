"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useToast } from "../../components/toast-provider";
import Icon from "../../components/portal-icon";
import { useT } from "../../components/i18n-provider";

type RequestedDocument = { id: string; name: string };

export default function DocumentUploadForm({ applicationId, requests = [], requestId, onRequestChange, onUploaded }: { applicationId: string; requests?: RequestedDocument[]; requestId: string; onRequestChange: (id: string) => void; onUploaded?: () => void }) {
  const router = useRouter();
  const { showToast } = useToast();
  const t = useT();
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
      if (!response.ok) { showToast(body.error ? t.dynamic(body.error) : t("Upload failed. Please try again."), "error"); return; }
      showToast(t("{name} uploaded and queued for review.", { name: body.name ?? file.name }));
      setFile(null); onRequestChange(""); onUploaded?.();
      router.refresh();
    } catch {
      showToast(t("Upload failed. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  }

  function selectFile(fileToSet: File | undefined) {
    if (!fileToSet) return;
    setFile(fileToSet);
  }

  return <form className="upload-form" onSubmit={upload}>{requests.length ? <label className="upload-request-select"><span>{t("For request")}</span><select value={requestId} onChange={(event) => onRequestChange(event.target.value)} disabled={busy}>{requests.map((request) => <option value={request.id} key={request.id}>{t.dynamic(request.name)}</option>)}<option value="">{t("Another document")}</option></select></label> : null}<div className="dropzone" role="button" tabIndex={0} onClick={() => fileInputRef.current?.click()} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); fileInputRef.current?.click(); } }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); selectFile(event.dataTransfer.files?.[0]); }}><span className="dropzone-icon"><Icon name="upload" size={20} /></span><strong>{t("Drop a file or browse")}</strong><p>{file ? file.name : t("Click here to choose a file · PDF, JPG, PNG")}</p><input ref={fileInputRef} className="document-file-input" type="file" accept="application/pdf,image/jpeg,image/png" required={!file} onChange={(event) => selectFile(event.target.files?.[0])} /></div><button className="primary-button" type="submit" disabled={busy || !file}>{busy ? t("Uploading…") : t("Upload document")}</button></form>;
}
