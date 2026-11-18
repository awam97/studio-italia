"use client";

import { useState } from "react";

type Slot = { label: string; startsAt: string; endsAt: string };

export default function AppointmentPicker({ slots }: { slots: Slot[] }) {
  const [selectedIndex, setSelectedIndex] = useState(1);
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function confirmAppointment() {
    const selected = slots[selectedIndex];
    if (!selected) return;
    setState("loading");
    setMessage("");
    try {
      const response = await fetch("/api/student/appointments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ startsAt: selected.startsAt, endsAt: selected.endsAt }) });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setState("error");
        setMessage(payload.error ?? "That time is no longer available. Choose another slot.");
        return;
      }
      setState("done");
      setMessage("Appointment confirmed. Refreshing your schedule…");
      window.location.reload();
    } catch {
      setState("error");
      setMessage("Unable to confirm the appointment. Check your connection and try again.");
    }
  }

  return <><div className="time-list">{slots.map((slot, index) => <div className={`time-slot ${index === selectedIndex ? "selected-time" : ""}`} key={slot.startsAt}><span>{slot.label}</span><button type="button" className={index === selectedIndex ? "selected-label" : "slot-button"} onClick={() => { setSelectedIndex(index); setState("idle"); setMessage(""); }} disabled={state === "loading"}>{index === selectedIndex ? "Selected" : "Select"}</button></div>)}</div><button type="button" className="primary-button confirm-button" onClick={confirmAppointment} disabled={state === "loading" || state === "done"}>{state === "loading" ? "Confirming…" : state === "done" ? "Confirmed" : "Confirm appointment"}</button>{message ? <small className={`appointment-feedback ${state === "error" ? "" : "success-feedback"}`}>{message}</small> : null}</>;
}
