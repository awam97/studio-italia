import PortalLayout from "../components/portal-layout";
import { BarList, MonthBars, StatTrend } from "../components/dashboard-charts";
import { getLocalUser } from "../../lib/local-repository";
import { getSmtpSettings, toPublicSmtpSettings } from "../../lib/portal-settings";
import { formatEuro, initialsOf } from "../../lib/phase-display";
import { activityVerbs } from "../../lib/activity-verbs";
import { computePlatformStats, loadDashboardSnapshot } from "../../lib/dashboard-stats";
import { requireSession } from "../../lib/session";

export const dynamic = "force-dynamic";

const timeAgo = (iso: string) => {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
};

const changeTitle = (action: string) => {
  const verb = activityVerbs[action] ?? action.toLowerCase().replaceAll("_", " ");
  return verb.charAt(0).toUpperCase() + verb.slice(1);
};

export default async function ItAdminPage() {
  const session = await requireSession("it_admin");
  const [user, snapshot, smtp] = await Promise.all([getLocalUser(session.userId), loadDashboardSnapshot(), getSmtpSettings().then(toPublicSmtpSettings).catch(() => null)]);
  const stats = computePlatformStats(snapshot);
  const name = user?.name ?? "IT Administrator";
  const euros = (cents: number) => formatEuro(cents).replace(/\.00$/, "");
  const moneyDelta = stats.collected.thisMonth - stats.collected.lastMonth;
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

  return <PortalLayout role="it_admin" name={name} initials={initialsOf(name)} active="Overview">
    <div className="portal-heading">
      <h1>Overview</h1>
      <div className="admin-status-strip" role="status">
        <span className="chip chip-green"><i aria-hidden="true" />System online</span>
        {smtp?.configured ? <span className="chip chip-green">Email configured</span> : <a className="chip chip-orange" href="/it-admin/settings?tab=email">Set up email</a>}
      </div>
    </div>

    <nav className="stat-strip swipe-row" aria-label="At a glance">
      <a className="stat-strip-item" href="/it-admin/messages"><strong>{stats.students.total}</strong><small>Students</small>{stats.students.newThisMonth ? <StatTrend tone="up" up>{stats.students.newThisMonth} new this month</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/it-admin/advisors"><strong>{stats.advisors.total}</strong><small>Advisors</small>{stats.advisors.total ? <StatTrend>About {plural(stats.advisors.averageStudents, "student")} each</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/it-admin/advisors"><strong>{stats.applications.active}</strong><small>Active applications</small>{stats.applications.completed ? <StatTrend>{stats.applications.completed} completed so far</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/it-admin/advisors"><strong>{euros(stats.collected.thisMonth)}</strong><small>Collected in {stats.collected.monthName}</small>{moneyDelta > 0 ? <StatTrend tone="up" up>{euros(moneyDelta)} more than {stats.collected.lastMonthName}</StatTrend> : stats.collected.lastMonth ? <StatTrend>{euros(stats.collected.lastMonth)} in {stats.collected.lastMonthName}</StatTrend> : null}</a>
      <a className="stat-strip-item" href="/it-admin/advisors"><strong>{stats.documentsToReview.count}</strong><small>Documents waiting for review</small>{stats.documentsToReview.oldestDays !== undefined ? <StatTrend tone="warn">{stats.documentsToReview.oldestDays === 0 ? "Oldest from today" : `Oldest waiting ${plural(stats.documentsToReview.oldestDays, "day")}`}</StatTrend> : null}</a>
    </nav>

    <div className="dashboard-row">
      <section className="portal-card dashboard-card" aria-labelledby="signups-title">
        <div className="card-heading"><h2 id="signups-title">New students per month</h2><span className="dashboard-note">Last 6 months</span></div>
        {stats.signups ? <MonthBars label="New students per month" months={stats.signups} format={(value) => String(value)} /> : <p className="muted-line">Sign-up dates are recorded once the portal runs on its database.</p>}
      </section>

      <section className="portal-card dashboard-card" aria-labelledby="phase-title">
        <div className="card-heading"><h2 id="phase-title">Students by phase</h2><span className="dashboard-note">All advisors</span></div>
        <BarList label="Students by current phase, all advisors" items={[...stats.phases.map((phase) => ({ key: String(phase.order), label: `${phase.order} · ${phase.name}`, count: phase.count })), { key: "completed", label: "Completed", count: stats.completed, muted: true }]} />
      </section>
    </div>

    <div className="dashboard-row dashboard-row-wide">
      <section className="portal-card dashboard-card" aria-labelledby="load-title">
        <div className="card-heading"><h2 id="load-title">Advisor workload</h2><a href="/it-admin/advisors">All advisors</a></div>
        {stats.workload.length ? <div className="dashboard-table-wrap"><table className="dashboard-table">
          <thead><tr><th scope="col">Advisor</th><th scope="col">Students</th><th scope="col">To review</th><th scope="col">Unread</th><th scope="col">Collected in {stats.collected.monthName}</th></tr></thead>
          <tbody>{stats.workload.map((advisor) => <tr key={advisor.id}>
            <th scope="row"><a href={`/it-admin/advisors/${encodeURIComponent(advisor.id)}`}>{advisor.name}</a></th>
            <td>{advisor.students}</td>
            <td>{advisor.toReview ? <span className="chip chip-orange">{advisor.toReview}</span> : 0}</td>
            <td>{advisor.unread}</td>
            <td>{euros(advisor.collectedThisMonth)}</td>
          </tr>)}</tbody>
        </table></div> : <p className="muted-line">No advisors yet.</p>}
      </section>

      <section className="portal-card dashboard-card" aria-labelledby="changes-title">
        <div className="card-heading"><h2 id="changes-title">Recent changes</h2></div>
        {stats.recentChanges.length ? <ul className="change-list">
          {stats.recentChanges.map((change) => <li key={change.id}><p><strong>{changeTitle(change.action)}</strong><small>{change.actorName} · {timeAgo(change.createdAt)}</small></p></li>)}
        </ul> : <p className="muted-line">Nothing has changed yet.</p>}
      </section>
    </div>
  </PortalLayout>;
}
