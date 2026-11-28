import PortalLayout from "../components/portal-layout";
import { BarList, MonthBars, StatTrend } from "../components/dashboard-charts";
import { getLocalUser } from "../../lib/local-repository";
import { getSmtpSettings, toPublicSmtpSettings } from "../../lib/portal-settings";
import { initialsOf } from "../../lib/phase-display";
import { activityVerbs } from "../../lib/activity-verbs";
import { computePlatformStats, loadDashboardSnapshot } from "../../lib/dashboard-stats";
import { requireSession } from "../../lib/session";
import { getTranslator } from "../../lib/i18n/server";
import { intlLocale, localeDir } from "../../lib/i18n/config";
import type { Translate } from "../../lib/i18n/translate";

export const dynamic = "force-dynamic";

const timeAgo = (t: Translate, iso: string) => {
  const format = new Intl.RelativeTimeFormat(intlLocale(t.locale), { numeric: "auto", style: "short" });
  const minutes = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return format.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours < 24) return format.format(-hours, "hour");
  return format.format(-Math.round(hours / 24), "day");
};

const changeTitle = (t: Translate, action: string) => {
  const verb = t.dynamic(activityVerbs[action] ?? action.toLowerCase().replaceAll("_", " "));
  return verb.charAt(0).toUpperCase() + verb.slice(1);
};

export default async function ItAdminPage() {
  const session = await requireSession("it_admin");
  const t = await getTranslator();
  const [user, snapshot, smtp] = await Promise.all([getLocalUser(session.userId), loadDashboardSnapshot(), getSmtpSettings().then(toPublicSmtpSettings).catch(() => null)]);
  const stats = computePlatformStats(snapshot, new Date(), intlLocale(t.locale));
  const name = user?.name ?? t("IT Administrator");
  const euros = (cents: number) => t.number(cents / 100, { style: "currency", currency: "EUR", maximumFractionDigits: cents % 100 ? 2 : 0 });
  const moneyDelta = stats.collected.thisMonth - stats.collected.lastMonth;

  return <PortalLayout role="it_admin" name={name} initials={initialsOf(name)} active="Overview">
    <div className="portal-heading">
      <h1>{t("Overview")}</h1>
      <div className="admin-status-strip" role="status">
        <span className="chip chip-green"><i aria-hidden="true" />{t("System online")}</span>
        {smtp?.configured ? <span className="chip chip-green">{t("Email configured")}</span> : <a className="chip chip-orange" href="/it-admin/settings?tab=email">{t("Set up email")}</a>}
      </div>
    </div>

    <nav className="stat-strip swipe-row" aria-label={t("At a glance")}>
      <a className="stat-strip-item" href="/it-admin/messages"><strong>{stats.students.total}</strong><small>{t("Students")}</small>{stats.students.newThisMonth ? <StatTrend tone="up" up>{t("New this month: {count}", { count: stats.students.newThisMonth })}</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/it-admin/advisors"><strong>{stats.advisors.total}</strong><small>{t("Advisors")}</small>{stats.advisors.total ? <StatTrend>{t("About {count} students each", { count: stats.advisors.averageStudents })}</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/it-admin/advisors"><strong>{stats.applications.active}</strong><small>{t("Active applications")}</small>{stats.applications.completed ? <StatTrend>{t("Completed so far: {count}", { count: stats.applications.completed })}</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/it-admin/advisors"><strong>{euros(stats.collected.thisMonth)}</strong><small>{t("Collected in {month}", { month: stats.collected.monthName })}</small>{moneyDelta > 0 ? <StatTrend tone="up" up>{t("{amount} more than {month}", { amount: euros(moneyDelta), month: stats.collected.lastMonthName })}</StatTrend> : stats.collected.lastMonth ? <StatTrend>{t("{amount} in {month}", { amount: euros(stats.collected.lastMonth), month: stats.collected.lastMonthName })}</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/it-admin/advisors"><strong>{stats.documentsToReview.count}</strong><small>{t("Documents waiting for review")}</small>{stats.documentsToReview.oldestDays !== undefined ? <StatTrend tone="warn">{stats.documentsToReview.oldestDays === 0 ? t("Oldest from today") : t("Oldest waiting: {count} days", { count: stats.documentsToReview.oldestDays })}</StatTrend> : null}</a>
    </nav>

    <div className="dashboard-row">
      <section className="portal-card dashboard-card" aria-labelledby="signups-title">
        <div className="card-heading"><h2 id="signups-title">{t("New students per month")}</h2><span className="dashboard-note">{t("Last 6 months")}</span></div>
        {stats.signups ? <MonthBars reverse={localeDir(t.locale) === "rtl"} label={t("New students per month")} months={stats.signups} format={(value) => t.number(value)} /> : <p className="muted-line">{t("Sign-up dates are recorded once the portal runs on its database.")}</p>}
      </section>

      <section className="portal-card dashboard-card" aria-labelledby="phase-title">
        <div className="card-heading"><h2 id="phase-title">{t("Students by phase")}</h2><span className="dashboard-note">{t("All advisors")}</span></div>
        <BarList label={t("Students by current phase, all advisors")} items={[...stats.phases.map((phase) => ({ key: String(phase.order), label: `${phase.order} · ${t.dynamic(phase.name)}`, count: phase.count })), { key: "completed", label: t("Completed"), count: stats.completed, muted: true }]} />
      </section>
    </div>

    <div className="dashboard-row dashboard-row-wide">
      <section className="portal-card dashboard-card" aria-labelledby="load-title">
        <div className="card-heading"><h2 id="load-title">{t("Advisor workload")}</h2><a href="/it-admin/advisors">{t("All advisors")}</a></div>
        {stats.workload.length ? <div className="dashboard-table-wrap"><table className="dashboard-table">
          <thead><tr><th scope="col">{t("Advisor")}</th><th scope="col">{t("Students")}</th><th scope="col">{t("To review")}</th><th scope="col">{t("Unread")}</th><th scope="col">{t("Collected in {month}", { month: stats.collected.monthName })}</th></tr></thead>
          <tbody>{stats.workload.map((advisor) => <tr key={advisor.id}>
            <th scope="row"><a href={`/it-admin/advisors/${encodeURIComponent(advisor.id)}`}>{advisor.name}</a></th>
            <td>{advisor.students}</td>
            <td>{advisor.toReview ? <span className="chip chip-orange">{advisor.toReview}</span> : 0}</td>
            <td>{advisor.unread}</td>
            <td>{euros(advisor.collectedThisMonth)}</td>
          </tr>)}</tbody>
        </table></div> : <p className="muted-line">{t("No advisors yet.")}</p>}
      </section>

      <section className="portal-card dashboard-card" aria-labelledby="changes-title">
        <div className="card-heading"><h2 id="changes-title">{t("Recent changes")}</h2></div>
        {stats.recentChanges.length ? <ul className="change-list">
          {stats.recentChanges.map((change) => <li key={change.id}><p><strong>{changeTitle(t, change.action)}</strong><small>{change.actorName} · {timeAgo(t, change.createdAt)}</small></p></li>)}
        </ul> : <p className="muted-line">{t("Nothing has changed yet.")}</p>}
      </section>
    </div>
  </PortalLayout>;
}
