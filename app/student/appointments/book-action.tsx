"use client";

import { useState } from "react";

export default function BookAppointmentAction({ startsAt, endsAt, label, className }: { startsAt: string; endsAt: string; label: string; className: string }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  async function book() {
    setState("loading");
    const response = await fetch("/api/student/appointments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ startsAt, endsAt }) });
    setState(response.ok ? "done" : "error");
  }
  return <><button className={className} onClick={book} disabled={state === "loading" || state === "done"}>{state === "loading" ? "Booking…" : state === "done" ? "Booked" : label}</button>{state === "error" ? <small className="appointment-feedback">That time is unavailable. Choose another slot.</small> : null}</>;
}
