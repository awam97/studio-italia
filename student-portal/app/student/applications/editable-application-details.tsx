"use client";

import { useEffect, useRef, useState } from "react";
import ApplicationDetailsCard from "../../components/application-details-card";
import Icon from "../../components/portal-icon";
import ApplicationForm from "./application-form";
import { useT } from "../../components/i18n-provider";

type ApplicationDetails = { id: string; status: string; country?: string; university?: string; programme?: string; applicationDate?: string; studyType?: string };

/** Study destination card; "Edit details" opens a dialog over the page (a full-screen sheet on phones). */
export default function EditableApplicationDetails({ application, compact = false }: { application: ApplicationDetails; compact?: boolean }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const locked = application.status === "COMPLETED";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (editing && !dialog.open) dialog.showModal();
    if (!editing && dialog.open) dialog.close();
  }, [editing]);

  return <>
    <ApplicationDetailsCard application={application} compact={compact} action={locked ? null : compact ? <button className="icon-button" type="button" aria-label={t("Edit study destination")} title={t("Edit study destination")} onClick={() => setEditing(true)}><Icon name="edit" size={18} /></button> : <button className="secondary-button" type="button" onClick={() => setEditing(true)}><Icon name="edit" size={16} />{t("Edit details")}</button>} />
    <dialog ref={dialogRef} className="portal-dialog" aria-labelledby={`edit-${application.id}-title`} onClose={() => setEditing(false)}>
      {editing ? <div className="portal-dialog-body">
        <div className="portal-dialog-header"><h2 id={`edit-${application.id}-title`}>{t("Edit study destination")}</h2><button className="icon-button" type="button" aria-label={t("Close")} onClick={() => setEditing(false)}><Icon name="close" /></button></div>
        <ApplicationForm application={application} onCancel={() => setEditing(false)} />
      </div> : null}
    </dialog>
  </>;
}
