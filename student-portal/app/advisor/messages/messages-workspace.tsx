"use client";

import { useMemo, useState } from "react";
import MessageThread from "../../components/message-thread";
import type { PortalMessage } from "../../../lib/local-repository";

type Conversation = { applicationId: string; applicationTitle: string; student: { id: string; name: string; email: string }; messages: PortalMessage[] };

function initials(name: string) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

export default function AdvisorMessagesWorkspace({ conversations, currentUserId }: { conversations: Conversation[]; currentUserId: string }) {
  const [items, setItems] = useState(conversations);
  const [selectedId, setSelectedId] = useState(conversations[0]?.applicationId ?? "");
  const selected = useMemo(() => items.find((conversation) => conversation.applicationId === selectedId) ?? items[0], [items, selectedId]);

  function markRead(messageIds: string[]) {
    if (!messageIds.length) return;
    setItems((current) => current.map((conversation) => conversation.applicationId === selected?.applicationId ? { ...conversation, messages: conversation.messages.map((message) => messageIds.includes(message.id) ? { ...message, read: true } : message) } : conversation));
  }

  return <div className="messages-workspace"><section className="portal-card messages-inbox-panel"><div className="card-heading"><div><span className="phase-eyebrow">CONVERSATIONS</span><h2>Student conversations</h2></div><span className="status-pill">{items.length}</span></div><div className="messages-inbox-list">{items.map((conversation) => { const unread = conversation.messages.filter((message) => message.recipientId === currentUserId && !message.read).length; const latest = conversation.messages[conversation.messages.length - 1]; return <button className={`messages-inbox-item ${conversation.applicationId === selected?.applicationId ? "active" : ""}`} type="button" key={conversation.applicationId} onClick={() => setSelectedId(conversation.applicationId)}><span className="avatar small-avatar">{initials(conversation.student.name)}</span><span className="messages-inbox-copy"><strong>{conversation.student.name}</strong><small>{conversation.applicationTitle}</small><em>{latest?.body ?? "No messages yet."}</em></span>{unread ? <b className="messages-unread-badge">{unread}</b> : null}</button>; })}</div></section>{selected ? <section className="portal-card messages-chat-panel"><div className="messages-chat-heading"><div><span className="phase-eyebrow">APPLICATION CONVERSATION</span><h2>{selected.student.name}</h2><p>{selected.applicationTitle} · {selected.student.email}</p></div><span className="status-pill">{selected.messages.filter((message) => message.recipientId === currentUserId && !message.read).length ? "New" : "Up to date"}</span></div><MessageThread key={selected.applicationId} initialMessages={selected.messages} currentUserId={currentUserId} applicationId={selected.applicationId} placeholder={`Reply to ${selected.student.name}…`} onRead={markRead} /></section> : <section className="portal-card messages-chat-panel"><p className="empty-state">Select a conversation to open the chat.</p></section>}</div>;
}
