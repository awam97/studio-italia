import PortalLayout from "../components/portal-layout";
import Icon, { type IconName } from "../components/portal-icon";
import { getAdvisorConversations, getAdvisorWorkspace, getLocalUser } from "../../lib/local-repository";
import { formatEuro, greeting, initialsOf } from "../../lib/phase-display";
import { requireSession } from "../../lib/session";
import { computeAdvisorStats, loadDashboardSnapshot } from "../../lib/dashboard-stats";
import { BarList, MonthBars, StatTrend, StatusRing } from "../components/dashboard-charts";
import { getTranslator } from "../../lib/i18n/server";
import { intlLocale, localeDir } from "../../lib/i18n/config";
import type { Translate } from "../../lib/i18n/translate";


type Task = { key: string; icon: IconName; tone: "orange" | "blue" | "green" | "grey"; title: string; detail: string; action: string; href: string; sortAt: string };

const timeAgo = (t: Translate, iso: string) => {
  const format = new Intl.RelativeTimeFormat(intlLocale(t.locale), { numeric: "always", style: "short" });
  const minutes = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return format.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours < 24) return format.format(-hours, "hour");
  return format.format(-Math.round(hours / 24), "day");
};

export default async function AdvisorPage() {
  const session = await requireSession("advisor_admin");
  const t = await getTranslator();
  const locale = intlLocale(t.locale);
  const [workspace, user, conversations, snapshot] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId), getAdvisorConversations(session.userId).catch(() => []), loadDashboardSnapshot(session.userId)]);
  const stats = computeAdvisorStats(snapshot, session.userId, new Date(), locale);
  const name = user?.name ?? t("Advisor");
  const activeStudentCount = new Set(workspace.students.map((item) => item.student.id)).size;
  const processingPayments = workspace.students.flatMap((item) => item.payments.filter((payment) => payment.status === "PROCESSING").map((payment) => ({ payment, item })));
  const todayKey = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(date);
  const today = todayKey(new Date());
  const timeLabel = (iso: string) => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Rome" }).format(new Date(iso));
  const dayLabel = (iso: string) => new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Rome" }).format(new Date(iso));
  const findApplication = (applicationId: string) => workspace.students.find((item) => item.application.id === applicationId);

  const tasks: Task[] = [
    ...workspace.pendingDocuments.map((document) => {
      const item = findApplication(document.applicationId);
      return { key: `doc-${document.id}`, icon: "documents" as const, tone: "blue" as const, title: t("Review {name}", { name: t.dynamic(document.name) }), detail: `${item?.student.name ?? t("Student")} · ${item?.application.title ?? t("Application")}`, action: t("Review"), href: "/advisor/documents", sortAt: "1" };
    }),
    ...processingPayments.map(({ payment, item }) => {
      const phase = item.phases.find((candidate) => candidate.id === payment.phaseId);
      return { key: `pay-${payment.id}`, icon: "payments" as const, tone: "orange" as const, title: t("Payment processing"), detail: `${item.student.name}${phase ? ` · ${t.dynamic(phase.name)}` : ""} · ${formatEuro(payment.amountCents, t)}`, action: t("View"), href: `/advisor/payments?studentId=${encodeURIComponent(item.student.id)}`, sortAt: "2" };
    }),
    ...workspace.upcomingAppointments.filter((appointment) => todayKey(new Date(appointment.startsAt)) === today).map((appointment) => {
      const item = findApplication(appointment.applicationId);
      return { key: `call-${appointment.id}`, icon: "appointments" as const, tone: "green" as const, title: t("Call at {time}", { time: timeLabel(appointment.startsAt) }), detail: `${item?.student.name ?? t("Student")} · ${item?.application.title ?? t("Application")}`, action: t("Open"), href: "/advisor/appointments", sortAt: "0" };
    }),
    ...conversations.flatMap((conversation) => {
      const last = conversation.messages[conversation.messages.length - 1];
      if (!last || last.senderRole !== "student") return [];
      return [{ key: `msg-${conversation.studentId}`, icon: "messages" as const, tone: "grey" as const, title: t("Unanswered message"), detail: `${conversation.student.name} · ${timeAgo(t, last.createdAt)}`, action: t("Reply"), href: `/advisor/messages?studentId=${encodeURIComponent(conversation.studentId)}`, sortAt: "3" }];
    }),
  ].sort((left, right) => left.sortAt.localeCompare(right.sortAt));

  const euros = (cents: number) => t.number(cents / 100, { style: "currency", currency: "EUR", maximumFractionDigits: cents % 100 ? 2 : 0 });
  const shortEuros = (cents: number) => cents >= 100000 ? t.number(cents / 100, { style: "currency", currency: "EUR", notation: "compact", maximumFractionDigits: 1 }) : euros(cents);
  const moneyDelta = stats.collected.thisMonth - stats.collected.lastMonth;
  const nextCall = workspace.upcomingAppointments[0];
  const inProgress = stats.phases.reduce((sum, phase) => sum + phase.count, 0);
  const statusLabels: Record<string, { label: string; chip: string }> = { IN_PROGRESS: { label: t("In progress"), chip: "chip-blue" }, DRAFT: { label: t("Draft"), chip: "chip-grey" }, COMPLETED: { label: t("Completed"), chip: "chip-green" }, PAUSED: { label: t("Paused"), chip: "chip-orange" } };
  const documentSegments = [
    { key: "APPROVED", label: t("Approved"), color: "#23905f" },
    { key: "REQUIRED", label: t("Requested, not uploaded"), color: "#c4cfda" },
    { key: "PENDING_REVIEW", label: t("Waiting for your review"), color: "#ed8b45" },
    { key: "REJECTED", label: t("Rejected, needs a new upload"), color: "#c94f4f" },
  ].map((segment) => ({ ...segment, count: stats.documents.byStatus.find((item) => item.key === segment.key)?.count ?? 0 }));
  const approvedShare = stats.documents.total ? Math.round(documentSegments[0].count / stats.documents.total * 100) : 0;

  return <PortalLayout role="advisor" name={name} initials={initialsOf(name)} active="Overview" counts={{ Students: activeStudentCount, Documents: workspace.pendingDocuments.length }}>
    <div className="portal-heading">
      <h1>{t("{greeting}, {name}", { greeting: greeting(new Date(), t), name: name.split(" ")[0] })}</h1>
      <a className="primary-button" href="/advisor/students?new=1"><Icon name="plus" size={16} /><span>{t("New student")}</span></a>
    </div>

    <nav className="stat-strip swipe-row" aria-label={t("At a glance")}>
      <a className="stat-strip-item" href="/advisor/students"><strong>{activeStudentCount}</strong><small>{t("Active students")}</small>{stats.students.newThisMonth ? <StatTrend tone="up" up>{t("New this month: {count}", { count: stats.students.newThisMonth })}</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/advisor/documents"><strong>{workspace.pendingDocuments.length}</strong><small>{t("Documents to review")}</small>{stats.documentsToReview.oldestDays !== undefined ? <StatTrend tone="warn">{stats.documentsToReview.oldestDays === 0 ? t("Oldest from today") : t("Oldest waiting: {count} days", { count: stats.documentsToReview.oldestDays })}</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/advisor/payments"><strong>{euros(stats.collected.thisMonth)}</strong><small>{t("Collected in {month}", { month: stats.collected.monthName })}</small>{moneyDelta > 0 ? <StatTrend tone="up" up>{t("{amount} more than {month}", { amount: euros(moneyDelta), month: stats.collected.lastMonthName })}</StatTrend> : stats.collected.lastMonth ? <StatTrend>{t("{amount} in {month}", { amount: euros(stats.collected.lastMonth), month: stats.collected.lastMonthName })}</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/advisor/messages"><strong>{stats.unread.count}</strong><small>{t("Unread messages")}</small>{stats.unread.count ? <StatTrend>{t("Students writing: {count}", { count: stats.unread.senders })}</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/advisor/appointments"><strong>{stats.nextSevenDays.filter((item) => item.kind === "call").length}</strong><small>{t("Calls in the next 7 days")}</small>{nextCall ? <StatTrend>{todayKey(new Date(nextCall.startsAt)) === today ? t("Next today at {time}", { time: timeLabel(nextCall.startsAt) }) : t("Next {day} at {time}", { day: dayLabel(nextCall.startsAt), time: timeLabel(nextCall.startsAt) })}</StatTrend> : null}</a>
    </nav>

    <div className="dashboard-row dashboard-row-wide">
      <section className="portal-card today-card" aria-labelledby="today-title">
        <div className="card-heading"><h2 id="today-title">{t("Needs you today")}</h2><span className="chip chip-grey">{t("Items: {count}", { count: tasks.length })}</span></div>
        {tasks.length ? <ul className="today-list">
          {tasks.map((task) => <li key={task.key}>
            <span className={`today-icon tone-${task.tone}`}><Icon name={task.icon} size={18} /></span>
            <p><strong>{task.title}</strong><small>{task.detail}</small></p>
            <a className="secondary-button" href={task.href}>{task.action}</a>
          </li>)}
        </ul> : <div className="today-empty"><span className="today-icon tone-green"><Icon name="check" size={18} /></span><p><strong>{t("You are all caught up")}</strong><small>{t("New uploads, payments and messages will show up here.")}</small></p></div>}
      </section>

      <section className="portal-card" aria-labelledby="week-title">
        <div className="card-heading"><h2 id="week-title">{t("Next 7 days")}</h2><a href="/advisor/appointments">{t("Calendar")}</a></div>
        {stats.nextSevenDays.length ? <ul className="week-list">
          {stats.nextSevenDays.slice(0, 6).map((item) => <li key={item.key}>
            <span className="week-when"><small className={todayKey(new Date(item.at)) === today ? "is-today" : undefined}>{todayKey(new Date(item.at)) === today ? t("Today") : new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", timeZone: "Europe/Rome" }).format(new Date(item.at))}</small><b>{item.kind === "call" ? timeLabel(item.at) : new Intl.DateTimeFormat(locale, { month: "short", timeZone: "Europe/Rome" }).format(new Date(item.at))}</b></span>
            <p><strong>{item.kind === "call" ? t("Call with {name}", { name: item.studentName }) : t("{phase} due", { phase: t.dynamic(item.phaseName) })}</strong><small>{item.kind === "call" ? t("30 min") : item.detail}</small></p>
            <span className={`chip ${item.kind === "call" ? "chip-blue" : "chip-orange"}`}>{item.kind === "call" ? t("Call") : t("Deadline")}</span>
          </li>)}
        </ul> : <p className="muted-line">{t("No calls or deadlines in the next 7 days.")}</p>}
      </section>
    </div>

    <div className="dashboard-row">
      <section className="portal-card dashboard-card" aria-labelledby="phase-title">
        <div className="card-heading"><h2 id="phase-title">{t("Students by phase")}</h2><span className="dashboard-note">{t("In progress: {count}", { count: inProgress })}</span></div>
        <BarList label={t("Students by current phase")} items={stats.phases.map((phase) => ({ key: String(phase.order), label: `${phase.order} · ${t.dynamic(phase.name)}`, count: phase.count }))} />
        <p className="dashboard-footnote"><span>{t("Completed all phases")} <b>{stats.completed}</b></span><span>{t("Paused")} <b>{stats.paused}</b></span><span>{t("No application yet")} <b>{stats.students.withoutApplication}</b></span></p>
      </section>

      <section className="portal-card dashboard-card" aria-labelledby="money-title">
        <div className="card-heading"><h2 id="money-title">{t("Payments received")}</h2><span className="dashboard-note">{t("Last 6 months")}</span></div>
        <div className="dashboard-figures">
          <span><b>{euros(stats.revenue.total)}</b><small>{t("Received, {from} to {to}", { from: stats.revenue.months[0].label, to: stats.revenue.months[stats.revenue.months.length - 1].label })}</small></span>
          <span><b>{euros(stats.revenue.toCollect)}</b><small>{t("Still to collect · payments: {count}", { count: stats.revenue.toCollectCount })}</small></span>
        </div>
        <MonthBars reverse={localeDir(t.locale) === "rtl"} label={t("Payments received per month")} months={stats.revenue.months} format={shortEuros} />
      </section>
    </div>

    <div className="dashboard-row">
      <section className="portal-card dashboard-card" aria-labelledby="apps-title">
        <div className="card-heading"><h2 id="apps-title">{t("Applications")}</h2><span className="dashboard-note">{t("Total: {count}", { count: stats.applications.total })}</span></div>
        <div className="dashboard-chips">{stats.applications.byStatus.map((item) => <a key={item.key} className={`chip ${statusLabels[item.key].chip}`} href="/advisor/students">{statusLabels[item.key].label} {item.count}</a>)}</div>
        {stats.topUniversities.length ? <>
          <h3 className="dashboard-subtitle">{t("Most chosen universities")}</h3>
          <BarList tone="orange" label={t("Most chosen universities")} items={stats.topUniversities.map((university) => ({ key: university.name, label: university.name, count: university.count }))} />
        </> : <p className="muted-line">{t("Universities appear here once students choose one.")}</p>}
      </section>

      <section className="portal-card dashboard-card" aria-labelledby="docs-title">
        <div className="card-heading"><h2 id="docs-title">{t("Documents")}</h2>{workspace.pendingDocuments.length ? <a href="/advisor/documents">{t("Review ({count})", { count: workspace.pendingDocuments.length })}</a> : null}</div>
        {stats.documents.total ? <StatusRing label={t("Documents")} segments={documentSegments} centre={t.number(approvedShare / 100, { style: "percent" })} caption={t("approved")} /> : <p className="muted-line">{t("No documents yet.")}</p>}
      </section>
    </div>
  </PortalLayout>;
}
