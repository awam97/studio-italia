"use client";

import { useMemo, useState } from "react";
import AppointmentActions from "../appointment-actions";

type AdvisorAppointment = {
  id: string;
  startsAt: string;
  endsAt: string;
  studentName: string;
};

const romeDateFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" });
const romeDateTimeFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const romeTimeFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function dateParts(value: string | Date) {
  const parts = romeDateFormatter.formatToParts(new Date(value));
  return { year: Number(parts.find((part) => part.type === "year")?.value), month: Number(parts.find((part) => part.type === "month")?.value), day: Number(parts.find((part) => part.type === "day")?.value) };
}

function dateKey(year: number, month: number, day: number) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function formatMonth(month: Date) {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(month);
}

function formatDateTime(value: string) {
  return romeDateTimeFormatter.format(new Date(value));
}

function formatTime(value: string) {
  return romeTimeFormatter.format(new Date(value));
}

function monthForAppointment(appointment?: AdvisorAppointment) {
  const now = appointment ? dateParts(appointment.startsAt) : dateParts(new Date());
  return new Date(Date.UTC(now.year, now.month - 1, 1));
}

export default function AdvisorCalendar({ appointments }: { appointments: AdvisorAppointment[] }) {
  const [viewMonth, setViewMonth] = useState(() => monthForAppointment(appointments[0]));
  const [selectedDay, setSelectedDay] = useState(() => { const first = appointments[0] ? dateParts(appointments[0].startsAt) : dateParts(new Date()); return dateKey(first.year, first.month, first.day); });
  const year = viewMonth.getUTCFullYear();
  const month = viewMonth.getUTCMonth();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const firstDayOffset = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const cells = [...Array(firstDayOffset).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  const appointmentsByDay = useMemo(() => {
    const grouped = new Map<string, AdvisorAppointment[]>();
    appointments.forEach((appointment) => { const parts = dateParts(appointment.startsAt); const key = dateKey(parts.year, parts.month, parts.day); grouped.set(key, [...(grouped.get(key) ?? []), appointment]); });
    return grouped;
  }, [appointments]);
  const selectedAppointments = appointmentsByDay.get(selectedDay) ?? [];

  function changeMonth(offset: number) {
    const next = new Date(Date.UTC(year, month + offset, 1));
    setViewMonth(next);
    setSelectedDay(dateKey(next.getUTCFullYear(), next.getUTCMonth() + 1, 1));
  }

  return <div className="advisor-calendar-layout"><article className="portal-card advisor-calendar-card"><div className="advisor-calendar-toolbar"><div><span className="phase-eyebrow">CONSULTING CALENDAR</span><h2>{formatMonth(viewMonth)}</h2></div><div className="calendar-nav"><button type="button" className="calendar-nav-button" onClick={() => changeMonth(-1)} aria-label="Previous month">‹</button><button type="button" className="calendar-nav-button" onClick={() => changeMonth(1)} aria-label="Next month">›</button></div></div><div className="advisor-calendar-weekdays">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <small key={day}>{day}</small>)}</div><div className="advisor-calendar-grid">{cells.map((day, index) => { if (!day) return <span className="advisor-calendar-empty" key={`empty-${index}`} />; const key = dateKey(year, month + 1, day); const dayAppointments = appointmentsByDay.get(key) ?? []; return <button type="button" className={`advisor-calendar-day ${key === selectedDay ? "selected" : ""} ${dayAppointments.length ? "has-appointments" : ""}`} key={key} onClick={() => setSelectedDay(key)} aria-label={`${key}, ${dayAppointments.length} appointment${dayAppointments.length === 1 ? "" : "s"}`}><b>{day}</b>{dayAppointments.slice(0, 2).map((appointment) => <span className="advisor-event-chip" key={appointment.id}><strong>{formatTime(appointment.startsAt)}</strong><small>{appointment.studentName}</small></span>)}{dayAppointments.length > 2 ? <em>+{dayAppointments.length - 2} more</em> : null}</button>; })}</div></article><aside className="portal-card advisor-calendar-agenda"><span className="phase-eyebrow">SELECTED DAY</span><h2>{selectedAppointments.length ? formatDateTime(selectedAppointments[0].startsAt).replace(/,? \d{2}:\d{2}$/, "") : selectedDay}</h2>{selectedAppointments.length ? <div className="advisor-agenda-list">{selectedAppointments.map((appointment) => <div className="advisor-agenda-item" key={appointment.id}><div><strong>{appointment.studentName}</strong><small>{formatDateTime(appointment.startsAt)} · 30-minute consultation</small></div><AppointmentActions appointmentId={appointment.id} /></div>)}</div> : <p className="empty-state">No appointments booked for this day.</p>}</aside></div>;
}
