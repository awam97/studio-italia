"use client";

import { useMemo, useState } from "react";
import AppointmentActions, { MeetLinkAction } from "../appointment-actions";
import Icon from "../../components/portal-icon";
import { useT } from "../../components/i18n-provider";
import type { Translate } from "../../../lib/i18n/translate";

type AdvisorAppointment = {
  id: string;
  startsAt: string;
  endsAt: string;
  studentName: string;
  applicationTitle: string;
  meetingUrl?: string;
};

const romeDateFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" });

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

function formatMonth(t: Translate, month: Date) {
  return t.date(month, { month: "long", year: "numeric", timeZone: "UTC" });
}

function formatTime(t: Translate, value: string) {
  return t.date(value, { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
}

function monthForAppointment(appointment?: AdvisorAppointment) {
  const now = appointment ? dateParts(appointment.startsAt) : dateParts(new Date());
  return new Date(Date.UTC(now.year, now.month - 1, 1));
}

export default function AdvisorCalendar({ appointments, canAddMeet = false }: { appointments: AdvisorAppointment[]; canAddMeet?: boolean }) {
  const t = useT();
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

  const now = dateParts(new Date());
  const todayKey = dateKey(now.year, now.month, now.day);
  const dayHeading = (key: string) => t.date(`${key}T12:00:00Z`, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  // Monday-first narrow weekday names: 1 January 2024 was a Monday.
  const weekdays = Array.from({ length: 7 }, (_, index) => t.date(Date.UTC(2024, 0, 1 + index), { weekday: "narrow", timeZone: "UTC" }));
  const groups = [...appointmentsByDay.entries()].sort(([a], [b]) => a.localeCompare(b));
  const row = (appointment: AdvisorAppointment) => <li className="advisor-call-row" key={appointment.id}>
    <span className="advisor-call-time"><strong>{formatTime(t, appointment.startsAt)}</strong><small>{t("30 min")}</small></span>
    <p><strong>{appointment.studentName}</strong><small>{appointment.applicationTitle}</small></p>
    <MeetLinkAction appointmentId={appointment.id} meetingUrl={appointment.meetingUrl} canAdd={canAddMeet} />
    <AppointmentActions appointmentId={appointment.id} studentName={appointment.studentName} when={t("{day} at {time}", { day: dayHeading(dateKey(dateParts(appointment.startsAt).year, dateParts(appointment.startsAt).month, dateParts(appointment.startsAt).day)), time: formatTime(t, appointment.startsAt) })} />
  </li>;

  return <div className="advisor-calendar-layout">
    <section className="portal-card advisor-calendar-card hide-mobile" aria-label={t("Month calendar")}>
      <div className="advisor-calendar-toolbar">
        <h2>{formatMonth(t, viewMonth)}</h2>
        <div className="calendar-nav"><button type="button" className="icon-button" onClick={() => changeMonth(-1)} aria-label={t("Previous month")}><Icon name="chevronLeft" size={18} /></button><button type="button" className="icon-button" onClick={() => changeMonth(1)} aria-label={t("Next month")}><Icon name="chevronRight" size={18} /></button></div>
      </div>
      <div className="advisor-calendar-weekdays" aria-hidden="true">{weekdays.map((day, index) => <small key={index}>{day}</small>)}</div>
      <div className="advisor-calendar-grid">{cells.map((day, index) => {
        if (!day) return <span className="advisor-calendar-empty" key={`empty-${index}`} />;
        const key = dateKey(year, month + 1, day);
        const count = appointmentsByDay.get(key)?.length ?? 0;
        return <button type="button" className={`advisor-calendar-day${key === selectedDay ? " selected" : ""}${count ? " has-appointments" : ""}${key === todayKey ? " today" : ""}`} key={key} onClick={() => setSelectedDay(key)} aria-pressed={key === selectedDay} aria-label={`${dayHeading(key)}, ${t("Calls: {count}", { count })}`}><b>{day}</b>{count ? <i aria-hidden="true">{count > 1 ? count : ""}</i> : null}</button>;
      })}</div>
      <div className="advisor-day-panel">
        <div className="card-heading"><h3>{dayHeading(selectedDay)}</h3><small>{selectedAppointments.length ? t("Calls: {count}", { count: selectedAppointments.length }) : t("No calls")}</small></div>
        {selectedAppointments.length ? <ul className="advisor-call-list">{selectedAppointments.map(row)}</ul> : null}
      </div>
    </section>
    <section className="portal-card advisor-upcoming-card" aria-labelledby="upcoming-calls-title">
      <div className="card-heading"><h2 id="upcoming-calls-title" className="quiet-title">{t("Upcoming")}</h2></div>
      {groups.length ? groups.map(([key, items]) => <div className="advisor-call-group" key={key}>
        <h3>{dayHeading(key)}</h3>
        <ul className="advisor-call-list">{items.map(row)}</ul>
      </div>) : <p className="muted-line">{t("No upcoming appointments.")}</p>}
    </section>
  </div>;
}
