import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import MessageThread from "../../components/message-thread";
import { getAdvisorConversations, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function AdvisorMessagesPage() {
  const session = await requireSession("advisor_admin");
  const [conversations, user] = await Promise.all([getAdvisorConversations(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  const unread = conversations.reduce((total, conversation) => total + conversation.messages.filter((message) => message.recipientId === session.userId && !message.read).length, 0);
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Messages" counts={{ Messages: unread }}><div className="portal-heading"><div><span className="portal-date">STUDENT SUPPORT</span><h1>Messages</h1><p>Answer questions from your assigned students.</p></div><span className="status-pill">{conversations.length} conversation{conversations.length === 1 ? "" : "s"}</span></div>{conversations.length ? <div className="message-conversation-list">{conversations.map((conversation) => <article className="portal-card message-conversation" key={conversation.applicationId}><div className="card-heading"><div><span className="phase-eyebrow">APPLICATION CONVERSATION</span><h2>{conversation.student.name}</h2><small className="muted-label">{conversation.applicationTitle} · {conversation.student.email}</small></div><span className="status-pill">{conversation.messages.filter((message) => message.recipientId === session.userId && !message.read).length ? "New" : "Up to date"}</span></div><MessageThread initialMessages={conversation.messages} currentUserId={session.userId} applicationId={conversation.applicationId} placeholder={`Reply to ${conversation.student.name}…`} /></article>)}</div> : <EmptyStateCard eyebrow="STUDENT SUPPORT" title="No conversations yet" description="Messages from assigned students will appear here when a conversation starts." />}</PortalLayout>;
}
