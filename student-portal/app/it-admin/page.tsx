import PortalLayout from "../components/portal-layout";
import Icon from "../components/portal-icon";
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
    <div className="portal-heading"><div><h1>Overview</h1><p>Platform health and accounts.</p></div></div>
    <div className="admin-status-strip" role="status">
      <span className="chip chip-green"><i aria-hidden="true" />System online</span>
      {smtp?.configured ? <span className="chip chip-green">Email configured</span> : <a className="chip chip-orange" href="/it-admin/settings?tab=email">Email not configured · set it up</a>}
    </div>
    <div className="advisor-counter-grid">
      {counters.map((counter) => <a className="portal-card advisor-counter" href={counter.href} key={counter.label}><strong>{counter.value}</strong><small>{counter.label}</small><span>{counter.link}<Icon name="chevronRight" size={14} /></span></a>)}
    </div>
    <div className="admin-link-grid">
      <a className="portal-card admin-link-card" href="/it-admin/settings"><span className="today-icon tone-grey"><Icon name="settings" size={18} /></span><p><strong>General settings</strong><small>Portal name, support email, timezone, registrations</small></p><Icon name="chevronRight" size={16} /></a>
      <a className="portal-card admin-link-card" href="/it-admin/support"><span className="today-icon tone-grey"><Icon name="support" size={18} /></span><p><strong>Support requests</strong><small>0 open</small></p><Icon name="chevronRight" size={16} /></a>
    </div>
  </PortalLayout>;
}
