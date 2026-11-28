"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../components/toast-provider";
import { useConfirm } from "../components/confirm-provider";
import Icon from "../components/portal-icon";
import { useT } from "../components/i18n-provider";

export default function AppointmentActions({ appointmentId, studentName, when }: { appointmentId: string; studentName?: string; when?: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const t = useT();
  async function cancel() {
    try {
      const response = await fetch(`/api/advisor/appointments/${appointmentId}`, { method: "DELETE" });
      if (response.ok) { showToast(t("Appointment cancelled. The student has been notified.")); router.refresh(); return; }
      showToast(t("Could not cancel the appointment."), "error");
    } catch {
      showToast(t("Could not cancel the appointment. Check your connection and try again."), "error");
    }
    return false;
  }
  return <button className="text-action danger" type="button" onClick={() => void confirm({
    title: t("Cancel this call?"),
    message: studentName && when ? t("The call with {name} on {when} will be cancelled and the student will be told by email.", { name: studentName, when }) : studentName ? t("The call with {name} will be cancelled and the student will be told by email.", { name: studentName }) : t("The call will be cancelled and the student will be told by email."),
    confirmLabel: t("Cancel call"), cancelLabel: t("Keep call"), busyLabel: t("Cancelling…"), tone: "danger", icon: "appointments", action: cancel,
  })}>{t("Cancel")}</button>;
}

/** "Join" for a call with a Google Meet link, or "Add Meet link" when Google is connected but the call has none. */
export function MeetLinkAction({ appointmentId, meetingUrl, canAdd }: { appointmentId: string; meetingUrl?: string; canAdd: boolean }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const t = useT();
  if (meetingUrl) return <a className="secondary-button meet-join" href={meetingUrl} target="_blank" rel="noopener noreferrer" aria-label={t("Join Google Meet")}><Icon name="video" size={16} /><span>{t("Join")}</span></a>;
  if (!canAdd) return <span className="chip chip-grey">{t("No video link")}</span>;
  async function add() {
    setBusy(true);
    try {
      const response = await fetch(`/api/advisor/appointments/${appointmentId}/meet`, { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (response.ok) { showToast(t("Google Meet link added. The student has been notified.")); router.refresh(); }
      else showToast(payload.error ? t.dynamic(payload.error) : t("Could not add the Google Meet link."), "error");
    } catch {
      showToast(t("Could not add the Google Meet link. Check your connection and try again."), "error");
    }
    setBusy(false);
  }
  return <button className="text-action" type="button" disabled={busy} onClick={add}>{busy ? t("Adding…") : t("Add Meet link")}</button>;
}
