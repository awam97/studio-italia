import PortalLayout from "../components/portal-layout";
import Icon, { type IconName } from "../components/portal-icon";
import { getAdvisorConversations, getAdvisorWorkspace, getLocalUser } from "../../lib/local-repository";
import { formatEuro, greeting, initialsOf } from "../../lib/phase-display";
import { requireSession } from "../../lib/session";

const quickLinks: { label: string; href: string; icon: IconName }[] = [
  { label: "New student", href: "/advisor/students?new=1", icon: "plus" },
  { label: "Phases and pricing", href: "/advisor/phases", icon: "phases" },
  { label: "Study destinations", href: "/advisor/destinations", icon: "destinations" },
  { label: "Appointments", href: "/advisor/appointments", icon: "appointments" },
];

type Task = { key: string; icon: IconName; tone: "orange" | "blue" | "green" | "grey"; title: string; detail: string; action: string; href: string; sortAt: string };

const timeAgo = (iso: string) => {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
};

export default async function AdvisorPage() {
  const session = await requireSession("advisor_admin");
  const [workspace, user, conversations] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId), getAdvisorConversations(session.userId).catch(() => [])]);
  const name = user?.name ?? "Advisor";
  const activeStudentCount = new Set(workspace.students.map((item) => item.student.id)).size;
  const processingPayments = workspace.students.flatMap((item) => item.payments.filter((payment) => payment.status === "PROCESSING").map((payment) => ({ payment, item })));
  const todayKey = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(date);
  const today = todayKey(new Date());
  const timeLabel = (iso: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }).format(new Date(iso));
  const dayLabel = (iso: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Rome" }).format(new Date(iso));
  const findApplication = (applicationId: string) => workspace.students.find((item) => item.application.id === applicationId);

  const tasks: Task[] = [
    ...workspace.pendingDocuments.map((document) => {
      const item = findApplication(document.applicationId);
      return { key: `doc-${document.id}`, icon: "documents" as const, tone: "blue" as const, title: `Review ${document.name}`, detail: `${item?.student.name ?? "Student"} · ${item?.application.title ?? "Application"}`, action: "Review", href: "/advisor/documents", sortAt: "1" };
    }),
    ...processingPayments.map(({ payment, item }) => {
      const phase = item.phases.find((candidate) => candidate.id === payment.phaseId);
      return { key: `pay-${payment.id}`, icon: "payments" as const, tone: "orange" as const, title: "Payment processing", detail: `${item.student.name}${phase ? ` · ${phase.name}` : ""} · ${formatEuro(payment.amountCents)}`, action: "View", href: `/advisor/payments?studentId=${encodeURIComponent(item.student.id)}`, sortAt: "2" };
    }),
    ...workspace.upcomingAppointments.filter((appointment) => todayKey(new Date(appointment.startsAt)) === today).map((appointment) => {
      const item = findApplication(appointment.applicationId);
      return { key: `call-${appointment.id}`, icon: "appointments" as const, tone: "green" as const, title: `Call at ${timeLabel(appointment.startsAt)}`, detail: `${item?.student.name ?? "Student"} · ${item?.application.title ?? "Application"}`, action: "Open", href: "/advisor/appointments", sortAt: "0" };
    }),
    ...conversations.flatMap((conversation) => {
      const last = conversation.messages[conversation.messages.length - 1];
      if (!last || last.senderRole !== "student") return [];
      return [{ key: `msg-${conversation.studentId}`, icon: "messages" as const, tone: "grey" as const, title: "Unanswered message", detail: `${conversation.student.name} · ${timeAgo(last.createdAt)}`, action: "Reply", href: `/advisor/messages?studentId=${encodeURIComponent(conversation.studentId)}`, sortAt: "3" }];
    }),
  ].sort((left, right) => left.sortAt.localeCompare(right.sortAt));

  const counters = [
    { label: "Active students", value: activeStudentCount, link: "Students", href: "/advisor/students" },
    { label: "Documents to review", value: workspace.pendingDocuments.length, link: "Documents", href: "/advisor/documents" },
    { label: "Payments processing", value: processingPayments.length, link: "Payments", href: "/advisor/payments" },
    { label: "Upcoming calls", value: workspace.upcomingAppointments.length, link: "Appointments", href: "/advisor/appointments" },
  ];
  const nextCall = workspace.upcomingAppointments[0];
  const nextCallItem = nextCall ? findApplication(nextCall.applicationId) : undefined;
  const todayLabel = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Rome" }).format(new Date());

  return <PortalLayout role="advisor" name={name} initials={initialsOf(name)} active="Overview" counts={{ Students: activeStudentCount, Documents: workspace.pendingDocuments.length }}>
    <div className="portal-heading">
      <div>
        <span className="portal-date">{todayLabel}</span>
        <h1>{greeting()}, {name.split(" ")[0]}</h1>
        <p>{tasks.length ? `${tasks.length} thing${tasks.length === 1 ? "" : "s"} need${tasks.length === 1 ? "s" : ""} you today.` : "Nothing needs you right now."}</p>
      </div>
      <div className="page-actions"><a className="primary-button" href="/advisor/students?new=1"><Icon name="plus" size={16} />New student</a></div>
    </div>

    <div className="advisor-counter-grid">
      {counters.map((counter) => <a className="portal-card advisor-counter" href={counter.href} key={counter.label}>
        <strong>{counter.value}</strong>
        <small>{counter.label}</small>
        <span>{counter.link}<Icon name="chevronRight" size={14} /></span>
      </a>)}
    </div>

    <div className="advisor-overview-layout">
      <section className="portal-card today-card" aria-labelledby="today-title">
        <div className="card-heading"><h2 id="today-title">Needs you today</h2><span className="chip chip-grey">{tasks.length} item{tasks.length === 1 ? "" : "s"}</span></div>
        {tasks.length ? <ul className="today-list">
          {tasks.map((task) => <li key={task.key}>
            <span className={`today-icon tone-${task.tone}`}><Icon name={task.icon} size={18} /></span>
            <p><strong>{task.title}</strong><small>{task.detail}</small></p>
            <a className="secondary-button" href={task.href}>{task.action}</a>
          </li>)}
        </ul> : <div className="today-empty"><span className="today-icon tone-green"><Icon name="check" size={18} /></span><p><strong>You are all caught up</strong><small>New uploads, payments and messages will show up here.</small></p></div>}
      </section>

      <aside className="advisor-overview-side">
        <section className="portal-card side-card">
          <div className="card-heading"><h2>Next call</h2><a href="/advisor/appointments">Calendar</a></div>
          {nextCall ? <div className="call-detail">
            <span className="calendar-icon"><small>{new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "Europe/Rome" }).format(new Date(nextCall.startsAt))}</small><b>{new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: "Europe/Rome" }).format(new Date(nextCall.startsAt))}</b></span>
            <p><strong>{nextCallItem?.student.name ?? "Consulting call"}</strong><small>{dayLabel(nextCall.startsAt)} · {timeLabel(nextCall.startsAt)} · 30 min</small></p>
          </div> : <p className="muted-line">No upcoming appointments.</p>}
        </section>
        <section className="portal-card side-card" aria-label="Quick access">
          <h2>Quick access</h2>
          <div className="advisor-quick-links">
            {quickLinks.map((link) => <a className="advisor-quick-link" href={link.href} key={link.href}><Icon name={link.icon} size={18} /><strong>{link.label}</strong><Icon name="chevronRight" size={14} className="advisor-quick-arrow" /></a>)}
          </div>
        </section>
      </aside>
    </div>
  </PortalLayout>;
}
