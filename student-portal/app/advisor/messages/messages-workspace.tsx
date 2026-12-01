"use client";

import { useMemo, useState } from "react";
import MessageThread, { type MessageParticipant } from "../../components/message-thread";
import UserAvatar from "../../components/user-avatar";
import Icon from "../../components/portal-icon";
import type { AdvisorConversation } from "../../../lib/local-repository";
import { useT } from "../../components/i18n-provider";
import type { Translate } from "../../../lib/i18n/translate";

type Conversation = AdvisorConversation;
export type ConversationContext = Record<string, Array<{ id: string; title: string; university?: string; currentPhase?: string; progress: number }>>;

function applicationsLabel(t: Translate, count: number) { return t("Applications: {count}", { count }); }
const normalise = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function lastMessageTime(t: Translate, value?: string) {
  if (!value) return "";
  const date = new Date(value);
  const sameDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(date) === new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());
  return t.date(date, sameDay ? { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" } : { day: "numeric", month: "short", timeZone: "Europe/Rome" });
}

export default function AdvisorMessagesWorkspace({ conversations, currentUser, context = {}, adminView = false, initialStudentId }: { conversations: Conversation[]; currentUser: MessageParticipant; context?: ConversationContext; adminView?: boolean; initialStudentId?: string }) {
  const t = useT();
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
    <section className="portal-card messages-inbox-panel" aria-label={t("Conversations")}>
      <div className="messages-inbox-tools">
        <div className="messages-search"><Icon name="search" size={16} /><input type="search" aria-label={t("Search conversations")} placeholder={adminView ? t("Search students or advisors") : t("Search students")} value={query} onChange={(event) => setQuery(event.target.value)} /></div>
        {adminView && advisors.length > 1 ? <select aria-label={t("Filter by advisor")} value={advisorFilter} onChange={(event) => setAdvisorFilter(event.target.value)}><option value="">{t("All advisors")}</option>{advisors.map((advisor) => <option value={advisor.id} key={advisor.id}>{advisor.name}</option>)}</select> : null}
      </div>
      <div className="messages-inbox-list">{visible.length ? visible.map((conversation) => {
        const unread = conversation.messages.filter((message) => message.recipientId === currentUserId && !message.read).length;
        const latest = conversation.messages[conversation.messages.length - 1];
        return <button className={`messages-inbox-item ${conversation.studentId === selected?.studentId ? "active" : ""} ${unread ? "has-unread" : ""}`} type="button" key={conversation.studentId} onClick={() => { setSelectedId(conversation.studentId); setMobileChatOpen(true); }}>
          <UserAvatar userId={conversation.student.id} name={conversation.student.name} hasPhoto={conversation.student.hasPhoto} className="small-avatar" />
          <span className="messages-inbox-copy"><span className="messages-inbox-top"><strong>{conversation.student.name}</strong><small>{lastMessageTime(t, latest?.createdAt)}</small></span><em dir="auto">{latest ? `${latest.senderId === currentUserId ? t("You: ") : ""}${latest.body}` : adminView && conversation.advisor ? t("With {name}", { name: conversation.advisor.name }) : t("No messages yet")}</em></span>
          {unread ? <i className="messages-unread-dot" aria-label={t("Unread: {count}", { count: unread })} /> : null}
        </button>;
      }) : <p className="muted-line messages-empty">{t("No conversations match.")}</p>}</div>
    </section>
    {selected ? <section className="portal-card messages-chat-panel">
      <div className="messages-chat-heading">
        <button className="icon-button messages-back" type="button" aria-label={t("Back to conversations")} onClick={() => setMobileChatOpen(false)}><Icon name="chevronLeft" /></button>
        <div className="messages-chat-person"><UserAvatar userId={selected.student.id} name={selected.student.name} hasPhoto={selected.student.hasPhoto} className="small-avatar" /><div><h2>{adminView ? selected.student.name : <a className="kanban-student-link" href={`/advisor/students/${encodeURIComponent(selected.student.id)}`}>{selected.student.name}</a>}</h2><p>{adminView && selected.advisor ? t("With {name}", { name: selected.advisor.name }) : `${selected.student.email} · ${applicationsLabel(t, selected.applicationCount)}`}</p></div></div>
      </div>
      {adminView ? <p className="messages-admin-banner"><Icon name="help" size={16} />{taking ? t("You are taking part in this conversation. The student and advisor see your messages.") : t("You are reading as IT admin. Sending a message joins the conversation.")}</p> : null}
      <MessageThread key={selected.studentId} initialMessages={selected.messages} currentUserId={currentUserId} participants={[currentUser, selected.student, ...(selected.advisor ? [selected.advisor] : [])]} applicationId={selected.applicationId} placeholder={t("Write to {name}…", { name: selected.student.name.split(" ")[0] })} onRead={markRead} />
    </section> : <section className="portal-card messages-chat-panel"><p className="muted-line">{t("Select a conversation to open the chat.")}</p></section>}
    {!adminView && selected ? <aside className="portal-card messages-context" aria-label={t("Student context")}>
      <h2>{selected.student.name}</h2>
      <p className="muted-line small">{selected.student.email}</p>
      {studentContext.length ? <ul className="messages-context-list">{studentContext.map((application) => <li key={application.id}><strong>{application.title}</strong><small>{application.university ?? t("University not chosen")}</small><span>{application.currentPhase ? <>{t("Current phase:")} <b>{t.dynamic(application.currentPhase)}</b></> : t("No phase in progress")}</span><div className="progress-bar"><i style={{ width: `${application.progress}%` }} /></div></li>)}</ul> : <p className="muted-line small">{t("No applications yet.")}</p>}
      <a className="secondary-button" href={`/advisor/students/${encodeURIComponent(selected.student.id)}`}>{t("Open profile")}</a>
    </aside> : null}
  </div>;
}
