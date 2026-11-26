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

  if (!appointments.length) return null;
  const romeDateFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", weekday: "short", day: "numeric", month: "short" });
  const romeTimeFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
  return <div className="booked-list">{appointments.map((appointment) => <div className="portal-card booked-row" key={appointment.id}><span className="checklist-icon chip-blue" aria-hidden="true"><Icon name="appointments" size={18} /></span><div className="booked-row-text"><strong>Consulting call{advisorName ? ` with ${advisorName}` : ""}</strong><small>{romeDateFormatter.format(new Date(appointment.startsAt))}, {romeTimeFormatter.format(new Date(appointment.startsAt))} to {romeTimeFormatter.format(new Date(appointment.endsAt))} · Europe/Rome</small></div><span className="chip chip-green">Booked</span><button className="secondary-button" type="button" onClick={() => cancel(appointment.id)}>Cancel</button></div>)}</div>;
}
