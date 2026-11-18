const times = ["09:00 – 09:30", "10:30 – 11:00", "14:00 – 14:30", "16:30 – 17:00"];
import { requireSession } from "../../../lib/session";
import BookAppointmentAction from "./book-action";
import AppointmentList from "./appointment-list";
import { getStudentAppointments } from "../../../lib/local-repository";

export default async function AppointmentsPage() {
  const session = await requireSession("student");
  const appointments = await getStudentAppointments(session.userId);
  const slotDate = getNextWeekday(new Date());
  const dateKey = slotDate.toLocaleDateString("en-CA", { timeZone: "Europe/Rome" });
  const romeOffset = getRomeOffset(slotDate);
  const dateLabel = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", weekday: "long", day: "2-digit", month: "short" }).format(slotDate);
  const monthLabel = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", month: "long", year: "numeric" }).format(slotDate);
  return <main className="portal-shell"><aside className="portal-sidebar"><div className="portal-brand"><div className="portal-mark">S</div><div><strong>studio italia</strong><small>student portal</small></div></div><nav className="portal-nav" aria-label="Student navigation"><a href="/student">⌂ <span>Overview</span></a><a href="/student/journey">◌ <span>My journey</span></a><a href="/student/documents">▣ <span>Documents</span><em>2</em></a><a className="active" href="/student/appointments">◷ <span>Appointments</span></a><a href="/student/payments">€ <span>Payments</span></a><a href="/student#messages">♧ <span>Messages</span></a></nav><p className="portal-help">Need help?<br /><a href="/student#messages">Contact your advisor →</a></p></aside><section className="portal-main"><header className="portal-topbar"><span className="portal-crumb">Student portal <b>/</b> <strong>Appointments</strong></span><div className="portal-user"><span className="notification">♢<i /></span><span className="avatar">AM</span><strong>Amina M.</strong><span>⌄</span></div></header><div className="portal-heading"><div><span className="portal-date">ADVISOR AVAILABILITY</span><h1>Book a consulting call</h1><p>Choose a time with your assigned advisor, Giulia Conti.</p></div><span className="status-pill">Europe/Rome · CET</span></div><section className="portal-card booked-card"><div className="card-heading"><div><span className="phase-eyebrow">YOUR SCHEDULE</span><h2>Booked appointments</h2></div></div><AppointmentList initialAppointments={appointments} /></section><div className="appointment-layout"><article className="portal-card calendar-card"><div className="calendar-header"><strong>{monthLabel}</strong><span>‹ &nbsp;›</span></div><div className="calendar-grid"><span className="selected-day">{slotDate.getDate()}</span></div></article><article className="portal-card time-card"><h2>Available times · {dateLabel}</h2><div className="time-list">{times.map((time, index) => { const hour = ["09:00", "10:30", "14:00", "16:30"][index]; const end = ["09:30", "11:00", "14:30", "17:00"][index]; return <div className={`time-slot ${index === 1 ? "selected-time" : ""}`} key={time}><span>{time}</span><BookAppointmentAction startsAt={`${dateKey}T${hour}:00${romeOffset}`} endsAt={`${dateKey}T${end}:00${romeOffset}`} label={index === 1 ? "Selected" : "Select"} className={index === 1 ? "selected-label" : "slot-button"} /></div>; })}</div><BookAppointmentAction startsAt={`${dateKey}T10:30:00${romeOffset}`} endsAt={`${dateKey}T11:00:00${romeOffset}`} label="Confirm appointment" className="primary-button confirm-button" /></article></div><p className="appointment-note">Cancellation is free up to 24 hours before your call. A calendar invitation will be sent after confirmation.</p></section></main>;
}

function getNextWeekday(now: Date) {
  const date = new Date(now);
  date.setDate(date.getDate() + 1);
  while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1);
  return date;
}

function getRomeOffset(date: Date) {
  const label = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Rome", timeZoneName: "longOffset" }).formatToParts(date).find((part) => part.type === "timeZoneName")?.value ?? "GMT+01:00";
  return label.replace("GMT", "") || "+00:00";
}
