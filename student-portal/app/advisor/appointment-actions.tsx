"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../components/toast-provider";
import Icon from "../components/portal-icon";

export default function AppointmentActions({ appointmentId }: { appointmentId: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [state, setState] = useState<"idle" | "confirm" | "busy">("idle");
  async function cancel() {
    setState("busy");
    try {
      const response = await fetch(`/api/advisor/appointments/${appointmentId}`, { method: "DELETE" });
      if (response.ok) { showToast("Appointment cancelled. The student has been notified."); router.refresh(); }
      else showToast("Could not cancel the appointment.", "error");
    } catch {
      showToast("Could not cancel the appointment. Check your connection and try again.", "error");
    }
    setState("idle");
  }
  if (state === "confirm" || state === "busy") return <div className="appointment-confirm"><span className="muted-label">Cancel this call?</span><button className="secondary-button" type="button" disabled={state === "busy"} onClick={() => setState("idle")}>Keep</button><button className="danger-button" type="button" disabled={state === "busy"} onClick={cancel}>{state === "busy" ? "Cancelling…" : "Cancel call"}</button></div>;
  return <button className="text-action danger" type="button" onClick={() => setState("confirm")}>Cancel</button>;
}

/** "Join" for a call with a Google Meet link, or "Add Meet link" when Google is connected but the call has none. */
export function MeetLinkAction({ appointmentId, meetingUrl, canAdd }: { appointmentId: string; meetingUrl?: string; canAdd: boolean }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  if (meetingUrl) return <a className="secondary-button meet-join" href={meetingUrl} target="_blank" rel="noopener noreferrer" aria-label="Join Google Meet"><Icon name="video" size={16} /><span>Join</span></a>;
  if (!canAdd) return <span className="chip chip-grey">No video link</span>;
  async function add() {
    setBusy(true);
    try {
      const response = await fetch(`/api/advisor/appointments/${appointmentId}/meet`, { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (response.ok) { showToast("Google Meet link added. The student has been notified."); router.refresh(); }
      else showToast(payload.error ?? "Could not add the Google Meet link.", "error");
    } catch {
      showToast("Could not add the Google Meet link. Check your connection and try again.", "error");
    }
    setBusy(false);
  }
  return <button className="text-action" type="button" disabled={busy} onClick={add}>{busy ? "Adding…" : "Add Meet link"}</button>;
}
