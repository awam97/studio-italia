import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import Icon, { type IconName } from "../../components/portal-icon";
import ActivityFilters from "./activity-filters";
import { getAdvisorActivity, getAdvisorWorkspace, getLocalUser, type ActivityEntry } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";

const types: { value: string; label: string; entities: string[]; icon: IconName; href: string }[] = [
  { value: "documents", label: "Documents", entities: ["Document"], icon: "documents", href: "/advisor/documents" },
  { value: "payments", label: "Payments", entities: ["Payment"], icon: "payments", href: "/advisor/payments" },
  { value: "calls", label: "Calls", entities: ["Appointment"], icon: "appointments", href: "/advisor/appointments" },
  { value: "messages", label: "Messages", entities: ["Message"], icon: "messages", href: "/advisor/messages" },
  { value: "applications", label: "Applications and phases", entities: ["Application", "ApplicationPhase", "Phase", "StandardPhase", "AdvisorPhase"], icon: "journey", href: "/advisor/students" },
];

const verbs: Record<string, string> = {
  APPLICATION_CREATED: "created an application",
  APPLICATION_DETAILS_UPDATED: "updated application details",
  APPLICATION_SUBMITTED: "submitted an application",
  APPOINTMENT_BOOKED: "booked a call",
  APPOINTMENT_CANCELLED: "cancelled a call",
  DOCUMENT_DELETED: "deleted a document",
  DOCUMENT_REQUESTED: "requested a document",
  DOCUMENT_UPLOADED: "uploaded a document",
  DOCUMENT_APPROVED: "approved a document",
  DOCUMENT_REJECTED: "asked for changes to a document",
  MESSAGE_SENT: "sent a message",
  PAYMENT_COMPLETED: "completed a payment",
  PAYMENT_DELETED: "deleted an unpaid payment record",
  PAYMENT_FAILED: "had a payment fail",
  PAYMENT_STARTED: "started a payment",
  PAYMENT_UPDATED: "updated a payment record",
  PHASE_MOVED: "moved an application to a new phase",
  PHASE_PRICES_UPDATED: "updated phase prices",
  STANDARD_PHASE_PRICE_UPDATED: "updated a phase price",
  PROFILE_PHOTO_UPDATED: "updated a profile photo",
};

const describe = (entry: ActivityEntry, advisorId: string) => `${entry.actorId === advisorId ? "You" : entry.actorName} ${verbs[entry.action] ?? entry.action.toLowerCase().replaceAll("_", " ")}`;
const typeOf = (entry: ActivityEntry) => types.find((type) => type.entities.includes(entry.entity));

export default async function AdvisorActivityPage({ searchParams }: { searchParams: Promise<{ student?: string | string[]; type?: string | string[] }> }) {
  const session = await requireSession("advisor_admin");
  const params = await searchParams;
  const [workspace, user, activity] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId), getAdvisorActivity(session.userId)]);
  const name = user?.name ?? "Advisor";
  const students = [...new Map(workspace.students.map((item) => [item.student.id, { id: item.student.id, name: item.student.name }])).values()];
  const student = typeof params.student === "string" && students.some((item) => item.id === params.student) ? params.student : "";
  const type = typeof params.type === "string" && types.some((item) => item.value === params.type) ? params.type : "";
  const entries = activity.filter((entry) => (!student || entry.actorId === student) && (!type || typeOf(entry)?.value === type));
  const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(iso));
  const today = dayKey(new Date().toISOString());
  const yesterday = dayKey(new Date(Date.now() - 86_400_000).toISOString());
  const dayLabel = (key: string) => key === today ? "Today" : key === yesterday ? "Yesterday" : new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));
  const time = (iso: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }).format(new Date(iso));
  const groups = new Map<string, ActivityEntry[]>();
  for (const entry of entries) groups.set(dayKey(entry.createdAt), [...(groups.get(dayKey(entry.createdAt)) ?? []), entry]);
  const linkFor = (entry: ActivityEntry) => {
    const entryType = typeOf(entry);
    if (entryType?.value === "messages" && entry.actorRole === "student") return `/advisor/messages?studentId=${encodeURIComponent(entry.actorId)}`;
    if (entryType?.value === "payments" && entry.actorRole === "student") return `/advisor/payments?studentId=${encodeURIComponent(entry.actorId)}`;
    return entryType?.href ?? "/advisor/students";
  };
  const applicationOf = (entry: ActivityEntry) => workspace.students.find((item) => item.student.id === entry.actorId)?.application.title;

  return <PortalLayout role="advisor" name={name} initials={initialsOf(name)} active="Activity" counts={{ Documents: workspace.pendingDocuments.length }}>
    <div className="portal-heading"><div><h1>Recent activity</h1><p>What happened on your students&apos; applications.</p></div></div>
    <ActivityFilters students={students} student={student} type={type} types={types.map(({ value, label }) => ({ value, label }))} />
    {groups.size ? <section className="portal-card activity-card">
      {[...groups.entries()].map(([key, items]) => <div className="activity-group" key={key}>
        <h2>{dayLabel(key)}</h2>
        <ul className="activity-list">{items.map((entry) => <li key={entry.id}>
          <span className="today-icon tone-grey"><Icon name={typeOf(entry)?.icon ?? "activity"} size={16} /></span>
          <p><strong>{describe(entry, session.userId)}</strong>{applicationOf(entry) ? <small>{applicationOf(entry)}</small> : null}</p>
          <time dateTime={entry.createdAt}>{time(entry.createdAt)}</time>
          <a className="text-link" href={linkFor(entry)}>Open<Icon name="chevronRight" size={14} /></a>
        </li>)}</ul>
      </div>)}
    </section> : <EmptyStateCard icon="activity" title={student || type ? "Nothing matches these filters" : "No activity recorded"} description={student || type ? "Try another student or type." : "Changes to applications, documents, messages and payments will appear here."} actionHref={student || type ? "/advisor/activity" : undefined} actionLabel={student || type ? "Clear filters" : undefined} />}
  </PortalLayout>;
}
