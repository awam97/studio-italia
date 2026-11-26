import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import AdvisorMessagesWorkspace from "../../advisor/messages/messages-workspace";
import { getAdminConversations, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function ItAdminMessagesPage() {
  const session = await requireSession("it_admin");
  const [user, conversations] = await Promise.all([getLocalUser(session.userId), getAdminConversations()]);
  const name = user?.name ?? "IT Administrator";
  return <PortalLayout role="it_admin" name={name} initials="IT" active="Messages">
    <div className="portal-heading hide-mobile"><div><h1>All conversations</h1><p>Read any student and advisor conversation, and join when needed.</p></div></div>
    {conversations.length ? <AdvisorMessagesWorkspace adminView conversations={conversations} currentUser={{ id: session.userId, name, hasPhoto: Boolean(user?.avatarStorageKey) }} /> : <EmptyStateCard icon="messages" title="No conversations yet" description="Student and advisor conversations appear here once they start." />}
  </PortalLayout>;
}
