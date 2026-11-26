"use client";

import { useState } from "react";
import { buildConsultationCalendar, type BookedConsultation, type CalendarDay, type ConsultationSlot } from "../../../lib/appointments";
import { useToast } from "../../components/toast-provider";
import Icon from "../../components/portal-icon";

function monthStart(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 12));
}

export default function AppointmentPicker({ initialDate, bookedAppointments, applicationId }: { initialDate: string; bookedAppointments: BookedConsultation[]; applicationId: string }) {
  const { showToast } = useToast();
  const firstDate = new Date(initialDate);
  const firstMonth = monthStart(firstDate);
  const firstCalendar = buildConsultationCalendar(firstDate, bookedAppointments, firstMonth);
  const [viewMonth, setViewMonth] = useState(firstMonth);
  const [selectedDateKey, setSelectedDateKey] = useState(firstCalendar.initialDateKey);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const calendar = buildConsultationCalendar(firstDate, bookedAppointments, viewMonth);
  const slots = calendar.slotsByDate[selectedDateKey] ?? [];
  const selected = slots[selectedIndex];
  const selectedDate = new Date(`${selectedDateKey}T12:00:00Z`);
  const dateLabel = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", weekday: "long", day: "numeric", month: "long" }).format(selectedDate);
  const isFirstMonth = viewMonth.getUTCFullYear() === firstMonth.getUTCFullYear() && viewMonth.getUTCMonth() === firstMonth.getUTCMonth();

  async function confirmAppointment() {
    if (!selected) return;
    setState("loading");
    try {
      const response = await fetch("/api/student/appointments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ applicationId, startsAt: selected.startsAt, endsAt: selected.endsAt }) });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setState("error");
        showToast(payload.error ?? "That time is no longer available. Choose another slot.", "error");
        return;
      }
      setState("done");
      showToast("Appointment confirmed. Refreshing your schedule…");
      window.setTimeout(() => window.location.reload(), 650);
    } catch {
      setState("error");
      showToast("Unable to confirm the appointment. Check your connection and try again.", "error");
    }
  }

  function selectDate(day: CalendarDay) {
    if (!day.available) return;
    setSelectedDateKey(day.dateKey);
    setSelectedIndex(0);
    setState("idle");
  }

  function changeMonth(offset: number) {
    if (offset < 0 && isFirstMonth) return;
    const nextMonth = new Date(Date.UTC(viewMonth.getUTCFullYear(), viewMonth.getUTCMonth() + offset, 1, 12));
    const nextCalendar = buildConsultationCalendar(firstDate, bookedAppointments, nextMonth);
    setViewMonth(nextMonth);
    setSelectedDateKey(nextCalendar.initialDateKey);
    setSelectedIndex(0);
    setState("idle");
  }

  const confirmLabel = selected ? `Confirm ${new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", weekday: "short", day: "numeric", month: "short" }).format(selectedDate)}, ${selected.label.split(" ")[0]}` : "Choose a time";

  return <div className="booking-layout">
    <article className="portal-card booking-calendar">
      <div className="booking-calendar-header"><div><strong>{calendar.monthLabel}</strong><small>Europe/Rome · 30-minute slots</small></div><div className="booking-month-nav"><button type="button" className="icon-button" onClick={() => changeMonth(-1)} disabled={isFirstMonth} aria-label="Previous month"><Icon name="chevronLeft" /></button><button type="button" className="icon-button" onClick={() => changeMonth(1)} aria-label="Next month"><Icon name="chevronRight" /></button></div></div>
      <div className="booking-weekdays" aria-hidden="true">{["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <small key={`${day}-${index}`}>{day}</small>)}</div>
      <div className="booking-days">{calendar.calendarDays.map((day, index) => day ? <button type="button" key={day.dateKey} className={`${day.dateKey === selectedDateKey ? "is-selected" : ""} ${day.available ? "is-available" : ""}`} onClick={() => selectDate(day)} disabled={!day.available || state === "loading"} aria-pressed={day.dateKey === selectedDateKey} aria-label={`${day.dateKey}${day.available ? " available" : " unavailable"}`}>{day.dayNumber}</button> : <span key={`empty-${index}`} aria-hidden="true" />)}</div>
    </article>
    <article className="portal-card booking-slots">
      <h2>{dateLabel}</h2>
      <p className="muted-line small">Pick a free 30-minute slot. Times are in Europe/Rome.</p>
      {slots.length ? <div className="slot-grid" role="radiogroup" aria-label="Available times">{slots.map((slot: ConsultationSlot, index) => <button type="button" role="radio" aria-checked={index === selectedIndex} className={index === selectedIndex ? "is-selected" : ""} key={slot.startsAt} onClick={() => { setSelectedIndex(index); setState("idle"); }} disabled={state === "loading"} title={slot.label}>{slot.label.split(" ")[0]}</button>)}</div> : <p className="muted-line">No free slots on this date. Choose another day or the next month.</p>}
      <button type="button" className="primary-button booking-confirm" onClick={confirmAppointment} disabled={!selected || state === "loading" || state === "done"}>{state === "loading" ? "Confirming…" : state === "done" ? "Confirmed" : confirmLabel}</button>
      <small className="muted-line small">Free cancellation up to 24 hours before the call.</small>
    </article>
  </div>;
}
