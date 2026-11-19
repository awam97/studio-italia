"use client";

import { useState } from "react";
import { useToast } from "../components/toast-provider";

export default function AppointmentActions({ appointmentId }: { appointmentId: string }) {
  const { showToast } = useToast();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  async function cancel() {
    if (!window.confirm("Cancel this consulting call?")) return;
    setState("busy");
    try {
      const response = await fetch(`/api/advisor/appointments/${appointmentId}`, { method: "DELETE" });
      if (response.ok) { setState("done"); showToast("Appointment cancelled."); }
      else { setState("error"); showToast("Could not cancel the appointment.", "error"); }
    } catch {
      setState("error");
      showToast("Could not cancel the appointment. Check your connection and try again.", "error");
    }
  }
  if (state === "done") return <span className="muted-label">Cancelled — refresh</span>;
  return <div><button className="text-action danger" disabled={state === "busy"} onClick={cancel}>{state === "busy" ? "Cancelling…" : "Cancel"}</button></div>;
}
