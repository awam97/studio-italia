"use client";

import { useState } from "react";
import EmptyStateCard from "../../components/empty-state-card";
import { useToast } from "../../components/toast-provider";

type Appointment = { id: string; startsAt: string; endsAt: string; status: string };

export default function AppointmentList({ initialAppointments }: { initialAppointments: Appointment[] }) {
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

  if (!appointments.length) return <EmptyStateCard compact eyebrow="YOUR SCHEDULE" title="No appointments booked" description="Choose an available Rome-time slot below to schedule your first consulting call." actionHref="/student/appointments" actionLabel="View available slots" />;
  const romeDateFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", weekday: "long", day: "2-digit", month: "short" });
  const romeTimeFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
  return <div className="booked-appointments">{appointments.map((appointment) => <div className="booked-appointment" key={appointment.id}><div><strong>{romeDateFormatter.format(new Date(appointment.startsAt))}</strong><small>{romeTimeFormatter.format(new Date(appointment.startsAt))} – {romeTimeFormatter.format(new Date(appointment.endsAt))} · Europe/Rome</small></div><button className="text-action danger" onClick={() => cancel(appointment.id)}>Cancel</button></div>)}</div>;
}
