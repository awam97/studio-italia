"use client";

import { useMemo, useState } from "react";
import MessageThread, { type MessageParticipant } from "../../components/message-thread";
import UserAvatar from "../../components/user-avatar";
import Icon from "../../components/portal-icon";
import type { AdvisorConversation } from "../../../lib/local-repository";

type Conversation = AdvisorConversation;
export type ConversationContext = Record<string, Array<{ id: string; title: string; university?: string; currentPhase?: string; progress: number }>>;

function applicationsLabel(count: number) { return count === 1 ? "1 application" : `${count} applications`; }
const normalise = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function lastMessageTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  const sameDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(date) === new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());
  return new Intl.DateTimeFormat("en-GB", sameDay ? { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" } : { day: "numeric", month: "short", timeZone: "Europe/Rome" }).format(date);
}

export default function AdvisorMessagesWorkspace({ conversations, currentUser, context = {}, adminView = false, initialStudentId }: { conversations: Conversation[]; currentUser: MessageParticipant; context?: ConversationContext; adminView?: boolean; initialStudentId?: string }) {
  const [items, setItems] = useState(conversations);
  const [selectedId, setSelectedId] = useState(conversations.some((conversation) => conversation.studentId === initialStudentId) ? initialStudentId! : conversations[0]?.studentId ?? "");
  const [query, setQuery] = useState("");
  const [advisorFilter, setAdvisorFilter] = useState("");
  const [mobileChatOpen, setMobileChatOpen] = useState(Boolean(initialStudentId));
  const selected = useMemo(() => items.find((conversation) => conversation.studentId === selectedId) ?? items[0], [items, selectedId]);
  const currentUserId = currentUser.id;
  const advisors = useMemo(() => [...new Map(items.filter((item) => item.advisor).map((item) => [item.advisor!.id, item.advisor!])).values()], [items]);
  const visible = items.filter((conversation) => (!advisorFilter || conversation.advisor?.id === advisorFilter) && (!query.trim() || normalise(`${conversation.student.name} ${conversation.student.email} ${conversation.advisor?.name ?? ""}`).includes(normalise(query.trim()))));
  const studentContext = selected ? context[selected.studentId] ?? [] : [];
  const taking = adminView && selected?.messages.some((message) => message.senderId === currentUserId);

  function markRead(messageIds: string[]) {
    if (!messageIds.length) return;
    setItems((current) => current.map((conversation) => conversation.studentId === selected?.studentId ? { ...conversation, messages: conversation.messages.map((message) => messageIds.includes(message.id) ? { ...message, read: true } : message) } : conversation));
  }

  return <div className={`messages-workspace ${mobileChatOpen ? "is-chat-open" : ""} ${adminView ? "is-admin" : ""}`}>
    <section className="portal-card messages-inbox-panel" aria-label="Conversations">
      <div className="messages-inbox-tools">
        <div className="messages-search"><Icon name="search" size={16} /><input type="search" aria-label="Search conversations" placeholder={adminView ? "Search students or advisors" : "Search students"} value={query} onChange={(event) => setQuery(event.target.value)} /></div>
        {adminView && advisors.length > 1 ? <select aria-label="Filter by advisor" value={advisorFilter} onChange={(event) => setAdvisorFilter(event.target.value)}><option value="">All advisors</option>{advisors.map((advisor) => <option value={advisor.id} key={advisor.id}>{advisor.name}</option>)}</select> : null}
      </div>
      <div className="messages-inbox-list">{visible.length ? visible.map((conversation) => {
        const unread = conversation.messages.filter((message) => message.recipientId === currentUserId && !message.read).length;
        const latest = conversation.messages[conversation.messages.length - 1];
        return <button className={`messages-inbox-item ${conversation.studentId === selected?.studentId ? "active" : ""} ${unread ? "has-unread" : ""}`} type="button" key={conversation.studentId} onClick={() => { setSelectedId(conversation.studentId); setMobileChatOpen(true); }}>
          <UserAvatar userId={conversation.student.id} name={conversation.student.name} hasPhoto={conversation.student.hasPhoto} className="small-avatar" />
          <span className="messages-inbox-copy"><span className="messages-inbox-top"><strong>{conversation.student.name}</strong><small>{lastMessageTime(latest?.createdAt)}</small></span><em>{latest ? `${latest.senderId === currentUserId ? "You: " : ""}${latest.body}` : adminView && conversation.advisor ? `With ${conversation.advisor.name}` : "No messages yet"}</em></span>
          {unread ? <i className="messages-unread-dot" aria-label={`${unread} unread`} /> : null}
        </button>;
      }) : <p className="muted-line messages-empty">No conversations match.</p>}</div>
    </section>
    {selected ? <section className="portal-card messages-chat-panel">
      <div className="messages-chat-heading">
        <button className="icon-button messages-back" type="button" aria-label="Back to conversations" onClick={() => setMobileChatOpen(false)}><Icon name="chevronLeft" /></button>
        <div className="messages-chat-person"><UserAvatar userId={selected.student.id} name={selected.student.name} hasPhoto={selected.student.hasPhoto} className="small-avatar" /><div><h2>{selected.student.name}</h2><p>{adminView && selected.advisor ? `With ${selected.advisor.name}` : `${selected.student.email} · ${applicationsLabel(selected.applicationCount)}`}</p></div></div>
      </div>
      {adminView ? <p className="messages-admin-banner"><Icon name="help" size={16} />{taking ? "You are taking part in this conversation. The student and advisor see your messages." : "You are reading as IT admin. Sending a message joins the conversation."}</p> : null}
      <MessageThread key={selected.studentId} initialMessages={selected.messages} currentUserId={currentUserId} participants={[currentUser, selected.student, ...(selected.advisor ? [selected.advisor] : [])]} applicationId={selected.applicationId} placeholder={`Write to ${selected.student.name.split(" ")[0]}…`} onRead={markRead} />
    </section> : <section className="portal-card messages-chat-panel"><p className="muted-line">Select a conversation to open the chat.</p></section>}
    {!adminView && selected ? <aside className="portal-card messages-context" aria-label="Student context">
      <h2>{selected.student.name}</h2>
      <p className="muted-line small">{selected.student.email}</p>
      {studentContext.length ? <ul className="messages-context-list">{studentContext.map((application) => <li key={application.id}><strong>{application.title}</strong><small>{application.university ?? "University not chosen"}</small><span>{application.currentPhase ? <>Current phase: <b>{application.currentPhase}</b></> : "No phase in progress"}</span><div className="progress-bar"><i style={{ width: `${application.progress}%` }} /></div></li>)}</ul> : <p className="muted-line small">No applications yet.</p>}
      <a className="secondary-button" href="/advisor/students">Open in Students</a>
    </aside> : null}
  </div>;
}
