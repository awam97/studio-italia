import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { getLocalUser } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";

export default async function ItAdminSupportPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const session = await requireSession("it_admin");
  const { tab: requestedTab } = await searchParams;
  const tab = requestedTab === "closed" ? "closed" : "open";
  const user = await getLocalUser(session.userId);
  const name = user?.name ?? "IT Administrator";
  return <PortalLayout role="it_admin" name={name} initials={initialsOf(name)} active="Support requests">
    <div className="portal-heading"><div><h1>Support requests</h1><p>Receive and triage platform issues from students and advisors.</p></div></div>
    <nav className="portal-tabs" aria-label="Request status">
      <a className={tab === "open" ? "active" : ""} aria-current={tab === "open" ? "page" : undefined} href="/it-admin/support">Open<span className="count">0</span></a>
      <a className={tab === "closed" ? "active" : ""} aria-current={tab === "closed" ? "page" : undefined} href="/it-admin/support?tab=closed">Closed<span className="count">0</span></a>
    </nav>
    <EmptyStateCard icon="support" title={tab === "open" ? "No open support requests" : "No closed support requests"} description="Technical support requests from students and advisors will appear here." />
  </PortalLayout>;
}
