"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ARCHIVE_NOTE_MAX, ARCHIVE_REASONS, type ArchiveReasonCode } from "../../../../lib/archive-reasons";
import { closeContainingModal, ModalButton } from "../../../components/compact-ui";
import { useConfirm } from "../../../components/confirm-provider";
import { useT } from "../../../components/i18n-provider";
import Icon from "../../../components/portal-icon";
import { useToast } from "../../../components/toast-provider";

async function postArchive(applicationId: string, body: { archived: boolean; reason?: string; note?: string }) {
  const response = await fetch(`/api/advisor/applications/${encodeURIComponent(applicationId)}/archive`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({})) as { error?: string };
  return response.ok ? null : result.error ?? "";
}

/** Archive (with a reason) or restore the selected application, from the advisor's student page. */
export default function ArchiveApplicationButton({ applicationId, applicationLabel, studentName, archived }: { applicationId: string; applicationLabel: string; studentName: string; archived: boolean }) {
  const t = useT();
  const router = useRouter();
  const confirm = useConfirm();
  const { showToast } = useToast();

  if (archived) {
    async function restore() {
      await confirm({
        title: t("Restore this application?"),
        message: t("{name} gets it back in their active applications and is told. Its documents, payments and messages are as they were.", { name: studentName }),
        confirmLabel: t("Restore"),
        busyLabel: t("Restoring…"),
        icon: "restore",
        action: async () => {
          const error = await postArchive(applicationId, { archived: false }).catch(() => "");
          if (error !== null) { showToast(error ? t.dynamic(error) : t("Could not restore the application. Check your connection and try again."), "error"); return false; }
          showToast(t("Application restored"));
          router.refresh();
        },
      });
    }
    return <button className="secondary-button" type="button" onClick={restore}><Icon name="restore" size={16} />{t("Restore")}</button>;
  }

  return <ModalButton className="secondary-button" icon="archive" label={t("Archive")} title={t("Archive this application")}>
    <ArchiveForm applicationId={applicationId} applicationLabel={applicationLabel} studentName={studentName} />
  </ModalButton>;
}

function ArchiveForm({ applicationId, applicationLabel, studentName }: { applicationId: string; applicationLabel: string; studentName: string }) {
  const t = useT();
  const router = useRouter();
  const { showToast } = useToast();
  const [reason, setReason] = useState<ArchiveReasonCode | "">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const noteRequired = reason === "OTHER";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!reason) { setMissing(true); return; }
    setBusy(true);
    try {
      const error = await postArchive(applicationId, { archived: true, reason, note: note.trim() || undefined });
      if (error !== null) { showToast(error ? t.dynamic(error) : t("Could not archive the application. Check your connection and try again."), "error"); return; }
      showToast(t("Application archived"));
      closeContainingModal(form);
      router.refresh();
    } catch {
      showToast(t("Could not archive the application. Check your connection and try again."), "error");
    } finally {
      setBusy(false);
    }
  }

  return <form className="portal-modal-form archive-form" onSubmit={submit}>
    <p className="archive-form-intro">{t("{application} leaves your active students. Its history stays, {name} keeps their account and is told, and you can restore it at any time.", { application: applicationLabel, name: studentName })}</p>
    <fieldset className="archive-reasons" aria-invalid={missing && !reason ? true : undefined}>
      <legend>{t("Why is it being archived?")}</legend>
      {ARCHIVE_REASONS.map((item) => <label key={item.code} className={reason === item.code ? "is-selected" : ""}>
        <input type="radio" name="reason" value={item.code} checked={reason === item.code} onChange={() => { setReason(item.code); setMissing(false); }} disabled={busy} />
        <span>{t.dynamic(item.label)}</span>
      </label>)}
      {missing && !reason ? <small className="archive-form-error" role="alert">{t("Choose a reason")}</small> : null}
    </fieldset>
    <label><span>{noteRequired ? t("Note") : t("Note (optional)")}</span>
      <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={ARCHIVE_NOTE_MAX} rows={3} required={noteRequired} disabled={busy} placeholder={t("What did the student say? Anything to remember if they come back…")} />
    </label>
    <div className="portal-modal-actions"><button className="primary-button" type="submit" disabled={busy}>{busy ? t("Archiving…") : t("Archive application")}</button></div>
  </form>;
}
