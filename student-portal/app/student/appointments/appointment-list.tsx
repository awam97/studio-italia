"use client";

import { useState } from "react";
import Icon from "../../components/portal-icon";
import { useToast } from "../../components/toast-provider";
import { useConfirm } from "../../components/confirm-provider";
import { useT } from "../../components/i18n-provider";
import { intlLocale } from "../../../lib/i18n/config";

type Appointment = { id: string; startsAt: string; endsAt: string; status: string; meetingUrl?: string };

export default function AppointmentList({ initialAppointments, advisorName, meetEnabled = false }: { initialAppointments: Appointment[]; advisorName?: string; meetEnabled?: boolean }) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const t = useT();
  const [appointments, setAppointments] = useState(initialAppointments);

  async function cancel(id: string) {
    try {
      const response = await fetch(`/api/student/appointments/${id}`, { method: "DELETE" });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) { showToast(payload.error ? t.dynamic(payload.error) : t("Could not cancel appointment."), "error"); return false; }
      setAppointments((current) => current.filter((item) => item.id !== id));
      showToast(t("Appointment cancelled successfully."));
    } catch {
      showToast(t("Could not cancel appointment. Check your connection and try again."), "error");
      return false;
    }
  }

  if (!appointments.length) return <section className="portal-card empty-pattern"><span className="empty-pattern-icon"><Icon name="appointments" size={22} /></span><strong>{t("No calls booked")}</strong><p>{advisorName ? t("Book a 30-minute call with {name}.", { name: advisorName }) : t("Book a 30-minute call with your advisor.")}</p></section>;
  const locale = intlLocale(t.locale);
  const romeDateFormatter = new Intl.DateTimeFormat(locale, { timeZone: "Europe/Rome", weekday: "short", day: "numeric", month: "short" });
  const romeTimeFormatter = new Intl.DateTimeFormat(locale, { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
  const monthFormatter = new Intl.DateTimeFormat(locale, { timeZone: "Europe/Rome", month: "short" });
  const dayFormatter = new Intl.DateTimeFormat(locale, { timeZone: "Europe/Rome", day: "numeric" });
  return <section className="portal-card compact-list" aria-label={t("Booked calls")}>
    {advisorName ? <div className="compact-list-caption">{t("With {name} · times in Europe/Rome", { name: advisorName })}</div> : null}
    {appointments.map((appointment) => <div className="compact-list-row" key={appointment.id}>
      <span className="calendar-icon"><small>{monthFormatter.format(new Date(appointment.startsAt))}</small><b>{dayFormatter.format(new Date(appointment.startsAt))}</b></span>
      <p><strong>{romeDateFormatter.format(new Date(appointment.startsAt))}</strong><small>{romeTimeFormatter.format(new Date(appointment.startsAt))}–{romeTimeFormatter.format(new Date(appointment.endsAt))}</small></p>
      {appointment.meetingUrl ? <a className="secondary-button meet-join" href={appointment.meetingUrl} target="_blank" rel="noopener noreferrer"><Icon name="video" size={16} />{t("Join Google Meet")}</a> : meetEnabled ? <small className="muted-line small meet-pending">{t("Video link not added yet")}</small> : null}
      <button className="text-button danger" type="button" onClick={() => void confirm({ title: t("Cancel this call?"), message: advisorName ? t("Your call with {name} on {date} at {time} will be cancelled. You can book a new time afterwards.", { name: advisorName, date: romeDateFormatter.format(new Date(appointment.startsAt)), time: romeTimeFormatter.format(new Date(appointment.startsAt)) }) : t("Your call on {date} at {time} will be cancelled. You can book a new time afterwards.", { date: romeDateFormatter.format(new Date(appointment.startsAt)), time: romeTimeFormatter.format(new Date(appointment.startsAt)) }), confirmLabel: t("Cancel call"), cancelLabel: t("Keep call"), busyLabel: t("Cancelling…"), tone: "danger", icon: "appointments", action: () => cancel(appointment.id) })} aria-label={t("Cancel call on {date}", { date: romeDateFormatter.format(new Date(appointment.startsAt)) })}>{t("Cancel")}</button>
    </div>)}
  </section>;
}
