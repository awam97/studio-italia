"use client";

import { useState } from "react";
import Icon from "../../components/portal-icon";
import { useToast } from "../../components/toast-provider";

type Appointment = { id: string; startsAt: string; endsAt: string; status: string };

export default function AppointmentList({ initialAppointments, advisorName }: { initialAppointments: Appointment[]; advisorName?: string }) {
  const { showToast } = useToast();
  const [appointments, setAppointments] = useState(initialAppointments);

  async function cancel(id: string) {
    try {
      const response = await fetch(`/api/student/appointments/${id}`, { method: "DELETE" });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) { showToast(payload.error ?? "Could not cancel appointment.", "error"); return; }
      setAppointments((current) => current.filter((item) => item.id !== id));
      showToast("Appointment cancelled successfully.");
    } catch {
      showToast("Could not cancel appointment. Check your connection and try again.", "error");
    }
  }

  if (!appointments.length) return <section className="portal-card empty-pattern"><span className="empty-pattern-icon"><Icon name="appointments" size={22} /></span><strong>No calls booked</strong><p>Book a 30-minute call with {advisorName ?? "your advisor"}.</p></section>;
  const romeDateFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", weekday: "short", day: "numeric", month: "short" });
  const romeTimeFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
  const monthFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", month: "short" });
  const dayFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", day: "numeric" });
  return <section className="portal-card compact-list" aria-label="Booked calls">
    {advisorName ? <div className="compact-list-caption">With {advisorName} · times in Europe/Rome</div> : null}
    {appointments.map((appointment) => <div className="compact-list-row" key={appointment.id}>
      <span className="calendar-icon"><small>{monthFormatter.format(new Date(appointment.startsAt))}</small><b>{dayFormatter.format(new Date(appointment.startsAt))}</b></span>
      <p><strong>{romeDateFormatter.format(new Date(appointment.startsAt))}</strong><small>{romeTimeFormatter.format(new Date(appointment.startsAt))}–{romeTimeFormatter.format(new Date(appointment.endsAt))}</small></p>
      <button className="text-button danger" type="button" onClick={() => cancel(appointment.id)} aria-label={`Cancel call on ${romeDateFormatter.format(new Date(appointment.startsAt))}`}>Cancel</button>
    </div>)}
  </section>;
}
