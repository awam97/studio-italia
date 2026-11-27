import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import AdvisorMessagesWorkspace from "../../advisor/messages/messages-workspace";
import { getAdminConversations, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";

export default async function ItAdminMessagesPage() {
  const session = await requireSession("it_admin");
  const t = await getTranslator();
  const [user, conversations] = await Promise.all([getLocalUser(session.userId), getAdminConversations()]);
  const name = user?.name ?? t("IT Administrator");
  return <PortalLayout role="it_admin" name={name} initials="IT" active="Messages">
    <div className="portal-heading hide-mobile"><h1>{t("All conversations")}</h1></div>
    {conversations.length ? <AdvisorMessagesWorkspace adminView conversations={conversations} currentUser={{ id: session.userId, name, hasPhoto: Boolean(user?.avatarStorageKey) }} /> : <EmptyStateCard icon="messages" title={t("No conversations yet")} description={t("Student and advisor conversations appear here once they start.")} />}
  </PortalLayout>;
}
