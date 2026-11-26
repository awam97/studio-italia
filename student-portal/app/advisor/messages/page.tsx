import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import AdvisorMessagesWorkspace, { type ConversationContext } from "./messages-workspace";
import { getAdvisorConversations, getAdvisorStudents, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function AdvisorMessagesPage({ searchParams }: { searchParams: Promise<{ studentId?: string | string[] }> }) {
  const session = await requireSession("advisor_admin");
  const params = await searchParams;
  const [conversations, user, students] = await Promise.all([getAdvisorConversations(session.userId), getLocalUser(session.userId), getAdvisorStudents(session.userId)]);
  const context: ConversationContext = {};
  for (const entry of students) (context[entry.student.id] ??= []).push({ id: entry.application.id, title: entry.application.title, university: entry.application.university, currentPhase: entry.phases.find((phase) => phase.status === "CURRENT")?.name, progress: entry.application.progress });
  const name = user?.name ?? "Advisor";
  const unread = conversations.reduce((total, conversation) => total + conversation.messages.filter((message) => message.recipientId === session.userId && !message.read).length, 0);
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Messages" counts={{ Messages: unread }}>
    <div className="portal-heading hide-mobile"><div><h1>Messages</h1><p>{conversations.length} student conversation{conversations.length === 1 ? "" : "s"}{unread ? ` · ${unread} unread` : ""}</p></div></div>
    {conversations.length ? <AdvisorMessagesWorkspace conversations={conversations} context={context} initialStudentId={typeof params.studentId === "string" ? params.studentId : undefined} currentUser={{ id: session.userId, name, hasPhoto: Boolean(user?.avatarStorageKey) }} /> : <EmptyStateCard icon="messages" title="No conversations yet" description="Messages from your students appear here when a conversation starts." />}
  </PortalLayout>;
}
