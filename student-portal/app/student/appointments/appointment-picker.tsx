"use client";

import { useState } from "react";
import type { CalendarDay, ConsultationSlot } from "../../../lib/appointments";

export default function AppointmentPicker({ calendar }: { calendar: { monthLabel: string; initialDateKey: string; calendarDays: Array<CalendarDay | null>; slotsByDate: Record<string, ConsultationSlot[]> } }) {
  const [selectedDateKey, setSelectedDateKey] = useState(calendar.initialDateKey);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState("");
  const slots = calendar.slotsByDate[selectedDateKey] ?? [];
  const selected = slots[selectedIndex];
  const selectedDate = new Date(`${selectedDateKey}T12:00:00Z`);
  const dateLabel = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", weekday: "long", day: "2-digit", month: "short" }).format(selectedDate);

  async function confirmAppointment() {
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

  function selectDate(day: CalendarDay) {
    if (!day.available) return;
    setSelectedDateKey(day.dateKey);
    setSelectedIndex(0);
    setState("idle");
    setMessage("");
  }

  return <div className="appointment-layout"><article className="portal-card calendar-card"><div className="calendar-header"><strong>{calendar.monthLabel}</strong><span>Europe/Rome</span></div><div className="calendar-weekdays">{["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <small key={`${day}-${index}`}>{day}</small>)}</div><div className="calendar-grid">{calendar.calendarDays.map((day, index) => day ? <button type="button" key={day.dateKey} className={`${day.dateKey === selectedDateKey ? "selected-day" : ""} ${day.available ? "available-day" : "disabled-day"}`} onClick={() => selectDate(day)} disabled={!day.available || state === "loading"} aria-label={`${day.dateKey}${day.available ? " available" : " unavailable"}`}>{day.dayNumber}</button> : <span className="empty-day" key={`empty-${index}`} aria-hidden="true" />)}</div></article><article className="portal-card time-card"><h2>Available times · {dateLabel}</h2><div className="time-list">{slots.length ? slots.map((slot, index) => <div className={`time-slot ${index === selectedIndex ? "selected-time" : ""}`} key={slot.startsAt}><span>{slot.label}</span><button type="button" className={index === selectedIndex ? "selected-label" : "slot-button"} onClick={() => { setSelectedIndex(index); setState("idle"); setMessage(""); }} disabled={state === "loading"}>{index === selectedIndex ? "Selected" : "Select"}</button></div>) : <p className="empty-state">No available slots on this date. Choose another day.</p>}</div><button type="button" className="primary-button confirm-button" onClick={confirmAppointment} disabled={!selected || state === "loading" || state === "done"}>{state === "loading" ? "Confirming…" : state === "done" ? "Confirmed" : "Confirm appointment"}</button>{message ? <small className={`appointment-feedback ${state === "error" ? "" : "success-feedback"}`}>{message}</small> : null}</article></div>;
}
