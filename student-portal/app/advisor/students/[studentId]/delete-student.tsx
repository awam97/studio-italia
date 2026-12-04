"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ModalButton } from "../../../components/compact-ui";
import { useT } from "../../../components/i18n-provider";
import { useToast } from "../../../components/toast-provider";

/** Permanently deletes a (test) student after the advisor types the student's email. */
export default function DeleteStudentButton({ studentId, studentName, studentEmail }: { studentId: string; studentName: string; studentEmail: string }) {
  const t = useT();
  return <ModalButton className="secondary-button delete-student-open" icon="trash" label={t("Delete student")} title={t("Delete {name}?", { name: studentName })}>
    <DeleteStudentForm studentId={studentId} studentEmail={studentEmail} />
  </ModalButton>;
}

function DeleteStudentForm({ studentId, studentEmail }: { studentId: string; studentEmail: string }) {
  const t = useT();
  const router = useRouter();
  const { showToast } = useToast();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const matches = typed.trim().toLowerCase() === studentEmail.trim().toLowerCase();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!matches) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/advisor/students/${encodeURIComponent(studentId)}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmEmail: typed }) });
      const body = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) { showToast(body.error ? t.dynamic(body.error) : t("Could not delete the student. Check your connection and try again."), "error"); setBusy(false); return; }
      showToast(t("Student deleted"));
      router.push("/advisor/students");
      router.refresh();
    } catch {
      showToast(t("Could not delete the student. Check your connection and try again."), "error");
      setBusy(false);
    }
  }

  return <form className="portal-modal-form delete-student-form" onSubmit={submit}>
    <p>{t("This permanently deletes the account with its applications, documents and files, messages, calls, unpaid payment records and history. It cannot be undone. Use it for test accounts; for a real student who stops, archive the application instead.")}</p>
    <label><span>{t("Type {email} to confirm", { email: studentEmail })}</span>
      <input type="email" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" spellCheck={false} dir="ltr" disabled={busy} placeholder={studentEmail} />
    </label>
    <div className="portal-modal-actions"><button className="danger-button" type="submit" disabled={busy || !matches}>{busy ? t("Deleting…") : t("Delete permanently")}</button></div>
  </form>;
}
