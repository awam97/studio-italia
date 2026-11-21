import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function ItAdminSupportPage() {
  const session = await requireSession("it_admin");
  const user = await getLocalUser(session.userId);
  return <PortalLayout role="it_admin" name={user?.name ?? "IT Administrator"} initials="IT" active="Support requests">
    <div className="portal-heading"><div><span className="portal-date">TECHNICAL INBOX</span><h1>Support requests</h1><p>Receive and triage platform issues from students and advisors.</p></div><span className="status-pill">0 open</span></div>
    <EmptyStateCard eyebrow="SUPPORT INBOX" title="No support requests yet" description="New technical support requests will appear here when users contact the portal support team." />
  </PortalLayout>;
}
