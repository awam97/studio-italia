import PortalLayout from "../components/portal-layout";
import { getItAdminStats, getLocalUser } from "../../lib/local-repository";
import { getSmtpSettings, toPublicSmtpSettings } from "../../lib/portal-settings";
import { initialsOf } from "../../lib/phase-display";
import { requireSession } from "../../lib/session";

export const dynamic = "force-dynamic";

export default async function ItAdminPage() {
  const session = await requireSession("it_admin");
  const [user, stats, smtp] = await Promise.all([getLocalUser(session.userId), getItAdminStats(), getSmtpSettings().then(toPublicSmtpSettings).catch(() => null)]);
  const name = user?.name ?? "IT Administrator";
  const counters = [
    { label: "Advisors", value: stats.advisors, link: "Advisors", href: "/it-admin/advisors" },
    { label: "Students", value: stats.students, link: "Messages", href: "/it-admin/messages" },
    { label: "Active applications", value: stats.activeApplications, link: "Messages", href: "/it-admin/messages" },
    { label: "Pending documents", value: stats.pendingDocuments, link: "Messages", href: "/it-admin/messages" },
  ];
  return <PortalLayout role="it_admin" name={name} initials={initialsOf(name)} active="Overview">
    <div className="portal-heading">
      <h1>Overview</h1>
      <div className="admin-status-strip" role="status">
        <span className="chip chip-green"><i aria-hidden="true" />System online</span>
        {smtp?.configured ? <span className="chip chip-green">Email configured</span> : <a className="chip chip-orange" href="/it-admin/settings?tab=email">Set up email</a>}
      </div>
    </div>
    <nav className="stat-strip swipe-row" aria-label="At a glance">
      {counters.map((counter) => <a className="stat-strip-item" href={counter.href} key={counter.label}><strong>{counter.value}</strong><small>{counter.label}</small></a>)}
      <a className="stat-strip-item" href="/it-admin/support"><strong>0</strong><small>Open support requests</small></a>
    </nav>
  </PortalLayout>;
}
