"use client";

import { useState } from "react";

export default function AppointmentActions({ appointmentId }: { appointmentId: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  async function cancel() {
    if (!window.confirm("Cancel this consulting call?")) return;
    setState("busy");
    const response = await fetch(`/api/advisor/appointments/${appointmentId}`, { method: "DELETE" });
    setState(response.ok ? "done" : "error");
  }
  if (state === "done") return <span className="muted-label">Cancelled — refresh</span>;
  return <div><button className="text-action danger" disabled={state === "busy"} onClick={cancel}>{state === "busy" ? "Cancelling…" : "Cancel"}</button>{state === "error" ? <small className="appointment-feedback">Could not cancel.</small> : null}</div>;
}
