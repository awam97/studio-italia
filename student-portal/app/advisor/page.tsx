import PortalLayout from "../components/portal-layout";
import Icon, { type IconName } from "../components/portal-icon";
import { getAdvisorConversations, getAdvisorWorkspace, getLocalUser } from "../../lib/local-repository";
import { formatEuro, greeting, initialsOf } from "../../lib/phase-display";
import { requireSession } from "../../lib/session";
import { computeAdvisorStats, loadDashboardSnapshot } from "../../lib/dashboard-stats";
import { BarList, MonthBars, StatTrend, StatusRing } from "../components/dashboard-charts";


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
  const [workspace, user, conversations, snapshot] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId), getAdvisorConversations(session.userId).catch(() => []), loadDashboardSnapshot(session.userId)]);
  const stats = computeAdvisorStats(snapshot, session.userId);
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

  const euros = (cents: number) => formatEuro(cents).replace(/\.00$/, "");
  const shortEuros = (cents: number) => cents >= 100000 ? `€${(cents / 100000).toFixed(cents % 100000 ? 1 : 0)}k` : euros(cents);
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  const moneyDelta = stats.collected.thisMonth - stats.collected.lastMonth;
  const nextCall = workspace.upcomingAppointments[0];
  const inProgress = stats.phases.reduce((sum, phase) => sum + phase.count, 0);
  const statusLabels: Record<string, { label: string; chip: string }> = { IN_PROGRESS: { label: "In progress", chip: "chip-blue" }, DRAFT: { label: "Draft", chip: "chip-grey" }, COMPLETED: { label: "Completed", chip: "chip-green" }, PAUSED: { label: "Paused", chip: "chip-orange" } };
  const documentSegments = [
    { key: "APPROVED", label: "Approved", color: "#23905f" },
    { key: "REQUIRED", label: "Requested, not uploaded", color: "#c4cfda" },
    { key: "PENDING_REVIEW", label: "Waiting for your review", color: "#ed8b45" },
    { key: "REJECTED", label: "Rejected, needs a new upload", color: "#c94f4f" },
  ].map((segment) => ({ ...segment, count: stats.documents.byStatus.find((item) => item.key === segment.key)?.count ?? 0 }));
  const approvedShare = stats.documents.total ? Math.round(documentSegments[0].count / stats.documents.total * 100) : 0;

  return <PortalLayout role="advisor" name={name} initials={initialsOf(name)} active="Overview" counts={{ Students: activeStudentCount, Documents: workspace.pendingDocuments.length }}>
    <div className="portal-heading">
      <h1>{greeting()}, {name.split(" ")[0]}</h1>
      <a className="primary-button" href="/advisor/students?new=1"><Icon name="plus" size={16} /><span>New student</span></a>
    </div>

    <nav className="stat-strip swipe-row" aria-label="At a glance">
      <a className="stat-strip-item" href="/advisor/students"><strong>{activeStudentCount}</strong><small>Active students</small>{stats.students.newThisMonth ? <StatTrend tone="up" up>{stats.students.newThisMonth} new this month</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/advisor/documents"><strong>{workspace.pendingDocuments.length}</strong><small>Documents to review</small>{stats.documentsToReview.oldestDays !== undefined ? <StatTrend tone="warn">{stats.documentsToReview.oldestDays === 0 ? "Oldest from today" : `Oldest waiting ${plural(stats.documentsToReview.oldestDays, "day")}`}</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/advisor/payments"><strong>{euros(stats.collected.thisMonth)}</strong><small>Collected in {stats.collected.monthName}</small>{moneyDelta > 0 ? <StatTrend tone="up" up>{euros(moneyDelta)} more than {stats.collected.lastMonthName}</StatTrend> : stats.collected.lastMonth ? <StatTrend>{euros(stats.collected.lastMonth)} in {stats.collected.lastMonthName}</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/advisor/messages"><strong>{stats.unread.count}</strong><small>Unread messages</small>{stats.unread.count ? <StatTrend>From {plural(stats.unread.senders, "student")}</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/advisor/appointments"><strong>{stats.nextSevenDays.filter((item) => item.kind === "call").length}</strong><small>Calls in the next 7 days</small>{nextCall ? <StatTrend>Next {todayKey(new Date(nextCall.startsAt)) === today ? "today" : dayLabel(nextCall.startsAt)} at {timeLabel(nextCall.startsAt)}</StatTrend> : null}</a>
    </nav>

    <div className="dashboard-row dashboard-row-wide">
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

      <section className="portal-card" aria-labelledby="week-title">
        <div className="card-heading"><h2 id="week-title">Next 7 days</h2><a href="/advisor/appointments">Calendar</a></div>
        {stats.nextSevenDays.length ? <ul className="week-list">
          {stats.nextSevenDays.slice(0, 6).map((item) => <li key={item.key}>
            <span className="week-when"><small className={todayKey(new Date(item.at)) === today ? "is-today" : undefined}>{todayKey(new Date(item.at)) === today ? "Today" : new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", timeZone: "Europe/Rome" }).format(new Date(item.at))}</small><b>{item.kind === "call" ? timeLabel(item.at) : new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "Europe/Rome" }).format(new Date(item.at))}</b></span>
            <p><strong>{item.title}</strong><small>{item.detail}</small></p>
            <span className={`chip ${item.kind === "call" ? "chip-blue" : "chip-orange"}`}>{item.kind === "call" ? "Call" : "Deadline"}</span>
          </li>)}
        </ul> : <p className="muted-line">No calls or deadlines in the next 7 days.</p>}
      </section>
    </div>

    <div className="dashboard-row">
      <section className="portal-card dashboard-card" aria-labelledby="phase-title">
        <div className="card-heading"><h2 id="phase-title">Students by phase</h2><span className="dashboard-note">{inProgress} in progress</span></div>
        <BarList label="Students by current phase" items={stats.phases.map((phase) => ({ key: String(phase.order), label: `${phase.order} · ${phase.name}`, count: phase.count }))} />
        <p className="dashboard-footnote"><span>Completed all phases <b>{stats.completed}</b></span><span>Paused <b>{stats.paused}</b></span><span>No application yet <b>{stats.students.withoutApplication}</b></span></p>
      </section>

      <section className="portal-card dashboard-card" aria-labelledby="money-title">
        <div className="card-heading"><h2 id="money-title">Payments received</h2><span className="dashboard-note">Last 6 months</span></div>
        <div className="dashboard-figures">
          <span><b>{euros(stats.revenue.total)}</b><small>Received, {stats.revenue.months[0].label} to {stats.revenue.months[stats.revenue.months.length - 1].label}</small></span>
          <span><b>{euros(stats.revenue.toCollect)}</b><small>Still to collect · {plural(stats.revenue.toCollectCount, "payment")}</small></span>
        </div>
        <MonthBars label="Payments received per month" months={stats.revenue.months} format={shortEuros} />
      </section>
    </div>

    <div className="dashboard-row">
      <section className="portal-card dashboard-card" aria-labelledby="apps-title">
        <div className="card-heading"><h2 id="apps-title">Applications</h2><span className="dashboard-note">{stats.applications.total} total</span></div>
        <div className="dashboard-chips">{stats.applications.byStatus.map((item) => <a key={item.key} className={`chip ${statusLabels[item.key].chip}`} href="/advisor/students">{statusLabels[item.key].label} {item.count}</a>)}</div>
        {stats.topUniversities.length ? <>
          <h3 className="dashboard-subtitle">Most chosen universities</h3>
          <BarList tone="orange" label="Most chosen universities" items={stats.topUniversities.map((university) => ({ key: university.name, label: university.name, count: university.count }))} />
        </> : <p className="muted-line">Universities appear here once students choose one.</p>}
      </section>

      <section className="portal-card dashboard-card" aria-labelledby="docs-title">
        <div className="card-heading"><h2 id="docs-title">Documents</h2>{workspace.pendingDocuments.length ? <a href="/advisor/documents">Review {workspace.pendingDocuments.length}</a> : null}</div>
        {stats.documents.total ? <StatusRing label="Documents" segments={documentSegments} centre={`${approvedShare}%`} caption="approved" /> : <p className="muted-line">No documents yet.</p>}
      </section>
    </div>
  </PortalLayout>;
}
