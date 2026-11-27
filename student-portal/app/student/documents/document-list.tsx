"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "../../components/portal-icon";
import { useToast } from "../../components/toast-provider";
import DocumentUploadForm from "./upload-form";
import { Modal } from "../../components/compact-ui";
import { useConfirm } from "../../components/confirm-provider";
import { useT } from "../../components/i18n-provider";

type DocumentItem = { id: string; name: string; status: string; advisorNote?: string; canDelete: boolean };
type Filter = "ALL" | "TODO" | "REVIEW" | "APPROVED";

const statusMeta: Record<string, { label: "Required" | "In review" | "Approved" | "Needs changes"; tone: string; icon: "documents" | "upload" | "check" | "close" }> = {
  REQUIRED: { label: "Required", tone: "orange", icon: "upload" },
  PENDING_REVIEW: { label: "In review", tone: "blue", icon: "documents" },
  APPROVED: { label: "Approved", tone: "green", icon: "check" },
  REJECTED: { label: "Needs changes", tone: "red", icon: "close" },
};

/** Requested documents as a checklist, with the upload drop zone tied to a specific request. */
export default function DocumentList({ documents, applicationId, advisorName }: { documents: DocumentItem[]; applicationId: string; advisorName: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const t = useT();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const requests = documents.filter((document) => document.status === "REQUIRED").map((document) => ({ id: document.id, name: document.name }));
  const [requestId, setRequestId] = useState(requests[0]?.id ?? "");
  const [uploading, setUploading] = useState(false);
  const remaining = useMemo(() => documents.filter((document) => !deletedIds.includes(document.id)), [documents, deletedIds]);
  const counts = {
    ALL: remaining.length,
    TODO: remaining.filter((document) => document.status === "REQUIRED" || document.status === "REJECTED").length,
    REVIEW: remaining.filter((document) => document.status === "PENDING_REVIEW").length,
    APPROVED: remaining.filter((document) => document.status === "APPROVED").length,
  };
  const filtered = remaining.filter((document) => filter === "ALL" || filter === "TODO" && (document.status === "REQUIRED" || document.status === "REJECTED") || filter === "REVIEW" && document.status === "PENDING_REVIEW" || filter === "APPROVED" && document.status === "APPROVED");

  function startUpload(id: string) {
    setRequestId(id);
    setUploading(true);
  }

  function removeDocument(document: DocumentItem) {
    void confirm({ title: t("Delete {name}?", { name: t.dynamic(document.name) }), message: t("The file is removed for you and your advisor. This cannot be undone."), confirmLabel: t("Delete"), busyLabel: t("Deleting…"), tone: "danger", icon: "trash", action: () => deleteDocument(document) });
  }

  async function deleteDocument(document: DocumentItem) {
    setDeletingId(document.id);
    try {
      const response = await fetch(`/api/student/documents/${encodeURIComponent(document.id)}`, { method: "DELETE" });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) { showToast(body.error ? t.dynamic(body.error) : t("Could not delete the document."), "error"); router.refresh(); return false; }
      setDeletedIds((current) => [...current, document.id]);
      showToast(t("Document deleted."));
      router.refresh();
    } catch {
      showToast(t("Could not delete the document. Check your connection and try again."), "error");
      return false;
    } finally {
      setDeletingId(null);
    }
  }

  const tabs: Array<[Filter, string]> = [["ALL", t("All")], ["TODO", t("To do")], ["REVIEW", t("In review")], ["APPROVED", t("Approved")]];

  return <>
    <div className="tabs-toolbar">
      <div className="portal-tabs" role="tablist" aria-label={t("Filter documents")}>
        {tabs.map(([value, label]) => <button type="button" role="tab" aria-selected={filter === value} key={value} onClick={() => setFilter(value)}>{label}{counts[value] ? <span className="count">{counts[value]}</span> : null}</button>)}
      </div>
      <button className="primary-button" type="button" onClick={() => startUpload(requests[0]?.id ?? "")}><Icon name="upload" size={16} />{t("Upload")}</button>
    </div>
    <div className="documents-layout is-single">
      <section className="portal-card checklist-card" aria-label={t("Document checklist")}>
        {filtered.length ? filtered.map((document) => {
          const meta = statusMeta[document.status] ?? statusMeta.PENDING_REVIEW;
          return <div className="checklist-row" key={document.id}>
            <span className={`checklist-icon chip-${meta.tone}`} aria-hidden="true"><Icon name={meta.icon} size={18} /></span>
            <div className="checklist-text">
              <div className="checklist-title"><strong>{t.dynamic(document.name)}</strong><span className={`chip chip-${meta.tone}`}>{t(meta.label)}</span></div>
              {document.status === "REJECTED" && document.advisorNote ? <p className="checklist-note"><strong>{advisorName}:</strong> {document.advisorNote}</p>
                : document.status === "REQUIRED" && document.advisorNote ? <small>{document.advisorNote}</small> : null}
            </div>
            <div className="checklist-actions">
              {document.status === "REQUIRED" ? <button className="primary-button" type="button" onClick={() => startUpload(document.id)}><Icon name="upload" size={16} />{t("Upload")}</button> : null}
              {document.status === "REJECTED" ? <button className="secondary-button" type="button" onClick={() => startUpload("")}><Icon name="upload" size={16} />{t("Upload again")}</button> : null}
              {document.canDelete ? <button className="secondary-button" type="button" disabled={deletingId !== null} onClick={() => removeDocument(document)} aria-label={t("Delete {name}", { name: t.dynamic(document.name) })}><Icon name="trash" size={16} />{deletingId === document.id ? t("Deleting…") : t("Delete")}</button> : null}
            </div>
          </div>;
        }) : <div className="empty-pattern"><span className="empty-pattern-icon"><Icon name="documents" size={22} /></span><strong>{remaining.length ? t("Nothing in this list") : t("Nothing requested yet")}</strong><p>{remaining.length ? t("Try another tab.") : t("Your advisor will notify you when a document is needed.")}</p></div>}
      </section>
      <Modal open={uploading} onClose={() => setUploading(false)} title={t("Upload a document")}>
        <DocumentUploadForm applicationId={applicationId} requests={requests} requestId={requestId} onRequestChange={setRequestId} onUploaded={() => setUploading(false)} />
      </Modal>
    </div>
  </>;
}
