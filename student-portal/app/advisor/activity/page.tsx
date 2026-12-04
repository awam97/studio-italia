import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import Icon, { type IconName } from "../../components/portal-icon";
import ActivityFilters from "./activity-filters";
import { getAdvisorActivity, getAdvisorWorkspace, getLocalUser, type ActivityEntry } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";
import { activityVerbs as verbs } from "../../../lib/activity-verbs";
import { archiveReasonLabel } from "../../../lib/archive-reasons";
import type { MessageKey, Translate } from "../../../lib/i18n/translate";

const types: { value: string; label: MessageKey; entities: string[]; icon: IconName; href: string }[] = [
  { value: "documents", label: "Documents", entities: ["Document"], icon: "documents", href: "/advisor/documents" },
  { value: "payments", label: "Payments", entities: ["Payment"], icon: "payments", href: "/advisor/payments" },
  { value: "calls", label: "Calls", entities: ["Appointment"], icon: "appointments", href: "/advisor/appointments" },
  { value: "messages", label: "Messages", entities: ["Message"], icon: "messages", href: "/advisor/messages" },
  { value: "applications", label: "Applications and phases", entities: ["Application", "ApplicationPhase", "Phase", "StandardPhase", "AdvisorPhase"], icon: "journey", href: "/advisor/students" },
];

const describe = (t: Translate, entry: ActivityEntry, advisorId: string) => t("{actor} {action}", { actor: entry.actorId === advisorId ? t("You") : entry.actorName, action: t.dynamic(verbs[entry.action] ?? entry.action.toLowerCase().replaceAll("_", " ")) });
const typeOf = (entry: ActivityEntry) => types.find((type) => type.entities.includes(entry.entity));

export default async function AdvisorActivityPage({ searchParams }: { searchParams: Promise<{ student?: string | string[]; type?: string | string[] }> }) {
  const session = await requireSession("advisor_admin");
  const t = await getTranslator();
  const params = await searchParams;
  const [workspace, user, activity] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId), getAdvisorActivity(session.userId)]);
  const name = user?.name ?? t("Advisor");
  const students = [...new Map(workspace.students.map((item) => [item.student.id, { id: item.student.id, name: item.student.name }])).values()];
  const student = typeof params.student === "string" && students.some((item) => item.id === params.student) ? params.student : "";
  const type = typeof params.type === "string" && types.some((item) => item.value === params.type) ? params.type : "";
  const entries = activity.filter((entry) => (!student || entry.actorId === student) && (!type || typeOf(entry)?.value === type));
  const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(iso));
  const today = dayKey(new Date().toISOString());
  const yesterday = dayKey(new Date(Date.now() - 86_400_000).toISOString());
  const dayLabel = (key: string) => key === today ? t("Today") : key === yesterday ? t("Yesterday") : t.date(`${key}T12:00:00Z`, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const time = (iso: string) => t.date(iso, { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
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
    <div className="portal-heading"><h1>{t("Recent activity")}</h1></div>
    <ActivityFilters students={students} student={student} type={type} types={types.map(({ value, label }) => ({ value, label: t(label) }))} />
    {groups.size ? <section className="portal-card activity-card">
      {[...groups.entries()].map(([key, items]) => <div className="activity-group" key={key}>
        <h2>{dayLabel(key)}</h2>
        <ul className="activity-list">{items.map((entry) => <li key={entry.id}>
          <span className="today-icon tone-grey"><Icon name={typeOf(entry)?.icon ?? "activity"} size={16} /></span>
          <p><strong>{describe(t, entry, session.userId)}</strong>{applicationOf(entry) || entry.archiveReason ? <small>{[applicationOf(entry), entry.archiveReason ? t.dynamic(archiveReasonLabel(entry.archiveReason) ?? "") : ""].filter(Boolean).join(" · ")}</small> : null}</p>
          <time dateTime={entry.createdAt}>{time(entry.createdAt)}</time>
          <a className="text-link" href={linkFor(entry)}>{t("Open")}<Icon name="chevronRight" size={14} /></a>
        </li>)}</ul>
      </div>)}
    </section> : <EmptyStateCard icon="activity" title={student || type ? t("Nothing matches these filters") : t("No activity recorded")} description={student || type ? t("Try another student or type.") : t("Changes to applications, documents, messages and payments will appear here.")} actionHref={student || type ? "/advisor/activity" : undefined} actionLabel={student || type ? t("Clear filters") : undefined} />}
  </PortalLayout>;
}
