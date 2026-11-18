const times = ["09:00 – 09:30", "10:30 – 11:00", "14:00 – 14:30", "16:30 – 17:00"];
import PortalLayout from "../../components/portal-layout";
import { getStudentAppointments, getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import BookAppointmentAction from "./book-action";
import AppointmentList from "./appointment-list";

export default async function AppointmentsPage() {
  const session = await requireSession("student");
  const [appointments, overview] = await Promise.all([getStudentAppointments(session.userId), getStudentOverview(session.userId)]);
  const name = overview?.student?.name ?? "Student";
  const slotDate = getNextWeekday(new Date());
  const dateKey = slotDate.toLocaleDateString("en-CA", { timeZone: "Europe/Rome" });
  const romeOffset = getRomeOffset(slotDate);
  const dateLabel = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", weekday: "long", day: "2-digit", month: "short" }).format(slotDate);
  const monthLabel = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", month: "long", year: "numeric" }).format(slotDate);
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Appointments"><div className="portal-heading"><div><span className="portal-date">ADVISOR AVAILABILITY</span><h1>Book a consulting call</h1><p>Choose a time with your assigned advisor.</p></div><span className="status-pill">Europe/Rome · CET</span></div><section className="portal-card booked-card"><div className="card-heading"><div><span className="phase-eyebrow">YOUR SCHEDULE</span><h2>Booked appointments</h2></div></div><AppointmentList initialAppointments={appointments} /></section><div className="appointment-layout"><article className="portal-card calendar-card"><div className="calendar-header"><strong>{monthLabel}</strong><span>‹ &nbsp;›</span></div><div className="calendar-grid"><span className="selected-day">{slotDate.getDate()}</span></div></article><article className="portal-card time-card"><h2>Available times · {dateLabel}</h2><div className="time-list">{times.map((time, index) => { const hour = ["09:00", "10:30", "14:00", "16:30"][index]; const end = ["09:30", "11:00", "14:30", "17:00"][index]; return <div className={`time-slot ${index === 1 ? "selected-time" : ""}`} key={time}><span>{time}</span><BookAppointmentAction startsAt={`${dateKey}T${hour}:00${romeOffset}`} endsAt={`${dateKey}T${end}:00${romeOffset}`} label={index === 1 ? "Selected" : "Select"} className={index === 1 ? "selected-label" : "slot-button"} /></div>; })}</div><BookAppointmentAction startsAt={`${dateKey}T10:30:00${romeOffset}`} endsAt={`${dateKey}T11:00:00${romeOffset}`} label="Confirm appointment" className="primary-button confirm-button" /></article></div><p className="appointment-note">Cancellation is free up to 24 hours before your call. A calendar invitation will be sent after confirmation.</p></PortalLayout>;
}

function getNextWeekday(now: Date) { const date = new Date(now); date.setDate(date.getDate() + 1); while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1); return date; }
function getRomeOffset(date: Date) { const label = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Rome", timeZoneName: "longOffset" }).formatToParts(date).find((part) => part.type === "timeZoneName")?.value ?? "GMT+01:00"; return label.replace("GMT", "") || "+00:00"; }
