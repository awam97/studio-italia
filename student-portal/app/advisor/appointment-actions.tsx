"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../components/toast-provider";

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
