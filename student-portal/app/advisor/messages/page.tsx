import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import AdvisorMessagesWorkspace, { type ConversationContext } from "./messages-workspace";
import { getAdvisorConversations, getAdvisorStudents, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";

export default async function AdvisorMessagesPage({ searchParams }: { searchParams: Promise<{ studentId?: string | string[] }> }) {
  const session = await requireSession("advisor_admin");
  const t = await getTranslator();
  const params = await searchParams;
  const [conversations, user, students] = await Promise.all([getAdvisorConversations(session.userId), getLocalUser(session.userId), getAdvisorStudents(session.userId)]);
  const context: ConversationContext = {};
  for (const entry of students) (context[entry.student.id] ??= []).push({ id: entry.application.id, title: entry.application.title, university: entry.application.university, currentPhase: entry.phases.find((phase) => phase.status === "CURRENT")?.name, progress: entry.application.progress });
  const name = user?.name ?? t("Advisor");
  const unread = conversations.reduce((total, conversation) => total + conversation.messages.filter((message) => message.recipientId === session.userId && !message.read).length, 0);
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Messages" counts={{ Messages: unread }}>
    <div className="portal-heading hide-mobile"><h1>{t("Messages")}</h1></div>
    {conversations.length ? <AdvisorMessagesWorkspace conversations={conversations} context={context} initialStudentId={typeof params.studentId === "string" ? params.studentId : undefined} currentUser={{ id: session.userId, name, hasPhoto: Boolean(user?.avatarStorageKey) }} /> : <EmptyStateCard icon="messages" title={t("No conversations yet")} description={t("Messages from your students appear here when a conversation starts.")} />}
  </PortalLayout>;
}
