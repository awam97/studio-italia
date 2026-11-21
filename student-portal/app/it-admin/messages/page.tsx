import PortalLayout from "../../components/portal-layout";
import AdvisorMessagesWorkspace from "../../advisor/messages/messages-workspace";
import { getAdminConversations, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function ItAdminMessagesPage() {
  const session = await requireSession("it_admin");
  const [user, conversations] = await Promise.all([getLocalUser(session.userId), getAdminConversations()]);
  const name = user?.name ?? "IT Administrator";
  return <PortalLayout role="it_admin" name={name} initials="IT" active="Messages"><div className="portal-heading"><div><span className="portal-date">STUDENT SUPPORT</span><h1>All conversations</h1><p>Review and join conversations between students and advisors.</p></div><span className="status-pill">{conversations.length} conversation{conversations.length === 1 ? "" : "s"}</span></div>{conversations.length ? <AdvisorMessagesWorkspace conversations={conversations} currentUser={{ id: session.userId, name, hasPhoto: Boolean(user?.avatarStorageKey) }} /> : <p className="empty-state">No conversations yet.</p>}</PortalLayout>;
}
