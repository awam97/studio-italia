"use client";

import { useMemo, useState } from "react";
import MessageThread, { type MessageParticipant } from "../../components/message-thread";
import UserAvatar from "../../components/user-avatar";
import type { AdvisorConversation } from "../../../lib/local-repository";

type Conversation = AdvisorConversation;

function applicationsLabel(count: number) { return count === 1 ? "1 application" : `${count} applications`; }

export default function AdvisorMessagesWorkspace({ conversations, currentUser }: { conversations: Conversation[]; currentUser: MessageParticipant }) {
  const [items, setItems] = useState(conversations);
  const [selectedId, setSelectedId] = useState(conversations[0]?.studentId ?? "");
  const selected = useMemo(() => items.find((conversation) => conversation.studentId === selectedId) ?? items[0], [items, selectedId]);
  const currentUserId = currentUser.id;

  function markRead(messageIds: string[]) {
    if (!messageIds.length) return;
    setItems((current) => current.map((conversation) => conversation.studentId === selected?.studentId ? { ...conversation, messages: conversation.messages.map((message) => messageIds.includes(message.id) ? { ...message, read: true } : message) } : conversation));
  }

  return <div className="messages-workspace">
    <section className="portal-card messages-inbox-panel">
      <div className="card-heading"><div><span className="phase-eyebrow">CONVERSATIONS</span><h2>Student conversations</h2></div><span className="status-pill">{items.length}</span></div>
      <div className="messages-inbox-list">{items.map((conversation) => {
        const unread = conversation.messages.filter((message) => message.recipientId === currentUserId && !message.read).length;
        const latest = conversation.messages[conversation.messages.length - 1];
        return <button className={`messages-inbox-item ${conversation.studentId === selected?.studentId ? "active" : ""}`} type="button" key={conversation.studentId} onClick={() => setSelectedId(conversation.studentId)}>
          <UserAvatar userId={conversation.student.id} name={conversation.student.name} hasPhoto={conversation.student.hasPhoto} className="small-avatar" />
          <span className="messages-inbox-copy"><strong>{conversation.student.name}</strong><small>{conversation.student.email}</small><em>{latest?.body ?? "No messages yet."}</em></span>
          {unread ? <b className="messages-unread-badge">{unread}</b> : null}
        </button>;
      })}</div>
    </section>
    {selected ? <section className="portal-card messages-chat-panel">
      <div className="messages-chat-heading"><div className="messages-chat-person"><UserAvatar userId={selected.student.id} name={selected.student.name} hasPhoto={selected.student.hasPhoto} className="small-avatar" /><div><span className="phase-eyebrow">STUDENT CHAT</span><h2>{selected.student.name}</h2><p>{selected.student.email} · {applicationsLabel(selected.applicationCount)}</p></div></div><span className="status-pill">{selected.messages.filter((message) => message.recipientId === currentUserId && !message.read).length ? "New" : "Up to date"}</span></div>
      <MessageThread key={selected.studentId} initialMessages={selected.messages} currentUserId={currentUserId} participants={[currentUser, selected.student, ...(selected.advisor ? [selected.advisor] : [])]} applicationId={selected.applicationId} placeholder={`Reply to ${selected.student.name}…`} onRead={markRead} />
    </section> : <section className="portal-card messages-chat-panel"><p className="empty-state">Select a conversation to open the chat.</p></section>}
  </div>;
}
