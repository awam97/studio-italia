import PortalLayout from "../../components/portal-layout";
import { getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function MessagesPage() {
  const session = await requireSession("student");
  const user = await getLocalUser(session.userId);
  const name = user?.name ?? "Student";
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Messages"><div className="portal-heading"><div><span className="portal-date">ADVISOR SUPPORT</span><h1>Messages</h1><p>Contact your Studio Italia advisor about your application.</p></div></div><section className="portal-card"><h2>Message your advisor</h2><p className="empty-state">Messaging is ready for the next communication module. For now, contact support to reach your advisor.</p><a className="primary-button" href="mailto:support@studio-italia.local">Contact support</a></section></PortalLayout>;
}
