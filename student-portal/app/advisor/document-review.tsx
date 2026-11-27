"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "../components/toast-provider";
import { useConfirm } from "../components/confirm-provider";
import Icon from "../components/portal-icon";
import { useT } from "../components/i18n-provider";

export default function DocumentReview({ documentId, documentName, studentName }: { documentId: string; documentName?: string; studentName?: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const label = documentName ? t.dynamic(documentName) : t("this document");

  async function review(status: "APPROVED" | "REJECTED", advisorNote = "") {
    setBusy(true);
    try {
      const response = await fetch(`/api/advisor/documents/${documentId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, advisorNote: advisorNote.trim() || undefined }) });
      showToast(response.ok ? (status === "APPROVED" ? t("Document approved.") : t("Changes requested.")) : t("Could not update document."), response.ok ? "success" : "error");
      if (response.ok) { router.refresh(); return; }
      return false;
    } catch {
      showToast(t("Could not update document. Check your connection and try again."), "error");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function approve() {
    void confirm({ title: t("Approve {name}?", { name: label }), message: t("{student} is told it is accepted and won't need to upload it again.", { student: studentName ?? t("The student") }), confirmLabel: t("Approve"), busyLabel: t("Approving…"), icon: "check", action: () => review("APPROVED") });
  }

  function reject() {
    void confirm.withNote({ title: t("Send back {name}?", { name: label }), message: t("{student} is asked to upload a new version.", { student: studentName ?? t("The student") }), note: { label: t("What should the student change?"), placeholder: t("For example: the scan is cut off at the bottom"), required: true }, confirmLabel: t("Send back"), busyLabel: t("Sending…"), tone: "danger", icon: "close", action: (note) => review("REJECTED", note) });
  }

  return <div className="review-actions">
    <a className="icon-button review-open" href={`/api/documents/${documentId}/download`} target="_blank" rel="noreferrer" aria-label={t("Open file")} title={t("Open file")}><Icon name="eye" size={18} /></a>
    <button className="danger-button" type="button" disabled={busy} onClick={reject}>{t("Reject")}</button>
    <button className="primary-button" type="button" disabled={busy} onClick={approve}><Icon name="check" size={16} />{t("Approve")}</button>
  </div>;
}
