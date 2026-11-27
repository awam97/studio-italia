"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "./portal-icon";
import type { PortalMessage } from "../../lib/local-repository";
import { useToast } from "./toast-provider";
import UserAvatar from "./user-avatar";
import { getSupabaseBrowserClient } from "../../lib/supabase-browser";
import { useT } from "./i18n-provider";
import { intlLocale } from "../../lib/i18n/config";

export type MessageParticipant = { id: string; name: string; hasPhoto: boolean };

export default function MessageThread({ initialMessages, currentUserId, participants, applicationId, placeholder, onRead }: { initialMessages: PortalMessage[]; currentUserId: string; participants: MessageParticipant[]; applicationId?: string; placeholder?: string; onRead?: (messageIds: string[]) => void }) {
  const { showToast } = useToast();
  const t = useT();
  const newMessageText = t("New message received.");
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const historyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const history = historyRef.current;
    if (history) history.scrollTop = history.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    let active = true;
    let firstPoll = true;
    async function refreshMessages() {
      try {
        const response = await fetch(`/api/messages${applicationId ? `?applicationId=${encodeURIComponent(applicationId)}` : ""}`, { cache: "no-store" });
        if (!response.ok || !active) return;
        const payload = await response.json() as { messages?: PortalMessage[]; conversations?: Array<{ applicationId: string; messages: PortalMessage[] }> };
        const incoming = payload.messages ?? payload.conversations?.find((conversation) => conversation.applicationId === applicationId)?.messages ?? [];
        if (!incoming.length) return;
        setMessages((current) => {
          const known = new Set(current.map((message) => message.id));
          const newMessages = incoming.filter((message) => !known.has(message.id));
          if (!newMessages.length) return current;
          if (!firstPoll) showToast(newMessageText);
          return [...current, ...newMessages].sort((left, right) => left.createdAt.localeCompare(right.createdAt));
        });
        firstPoll = false;
      } catch {
        // The existing conversation remains usable while a refresh is unavailable.
      }
    }
    const interval = window.setInterval(refreshMessages, 2000);
    return () => { active = false; window.clearInterval(interval); };
  }, [applicationId, showToast, newMessageText]);

  useEffect(() => {
    if (!applicationId) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const channel = supabase.channel(`application-messages-${applicationId}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "Message", filter: `applicationId=eq.${applicationId}` }, (payload) => {
      const row = payload.new as { id?: string };
      if (!row.id) return;
      void fetch(`/api/messages?applicationId=${encodeURIComponent(applicationId)}`, { cache: "no-store" }).then((response) => response.ok ? response.json() as Promise<{ messages?: PortalMessage[]; conversations?: Array<{ applicationId: string; messages: PortalMessage[] }> }> : null).then((data) => {
        if (!data) return;
        const incoming = data.messages ?? data.conversations?.find((conversation) => conversation.applicationId === applicationId)?.messages ?? [];
        setMessages((current) => {
          const known = new Set(current.map((message) => message.id));
          const additions = incoming.filter((message) => !known.has(message.id));
          if (additions.length) showToast(newMessageText);
          return additions.length ? [...current, ...additions].sort((left, right) => left.createdAt.localeCompare(right.createdAt)) : current;
        });
      }).catch(() => undefined);
    }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [applicationId, showToast, newMessageText]);

  useEffect(() => {
    const unread = initialMessages.filter((message) => message.recipientId === currentUserId && !message.read);
    if (!unread.length) return;
    void Promise.all(unread.map((message) => fetch(`/api/messages/${message.id}`, { method: "PATCH" })));
    setMessages((current) => current.map((message) => unread.some((item) => item.id === message.id) ? { ...message, read: true } : message));
    onRead?.(unread.map((message) => message.id));
  }, [currentUserId, initialMessages, onRead]);

  async function send(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body, applicationId }) });
      const payload = (await response.json()) as { message?: PortalMessage; error?: string };
      if (!response.ok || !payload.message) { showToast(payload.error ? t.dynamic(payload.error) : t("Message could not be sent."), "error"); return; }
      setMessages((current) => [...current, payload.message!]);
      setBody("");
    } catch { showToast(t("Unable to send the message. Check your connection and try again."), "error"); }
    finally { setBusy(false); }
  }

  const dayFormatter = new Intl.DateTimeFormat(intlLocale(t.locale), { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Rome" });
  const timeFormatter = new Intl.DateTimeFormat(intlLocale(t.locale), { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
  const todayLabel = dayFormatter.format(new Date());
  let lastDay = "";

  return <div className="message-thread">
    <div className="message-history" aria-live="polite" ref={historyRef}>
      {messages.length ? messages.map((message) => {
        const ownMessage = message.senderId === currentUserId;
        const sender = participants.find((person) => person.id === message.senderId) ?? { id: message.senderId, name: message.senderName, hasPhoto: false };
        const day = dayFormatter.format(new Date(message.createdAt));
        const showDay = day !== lastDay;
        lastDay = day;
        return <div className="message-group" key={message.id}>
          {showDay ? <div className="message-day"><span>{day === todayLabel ? t("Today") : day}</span></div> : null}
          <article className={`message-entry ${ownMessage ? "message-entry-own" : ""}`}>
            {ownMessage ? null : <UserAvatar userId={sender.id} name={sender.name} hasPhoto={sender.hasPhoto} className="small-avatar message-entry-avatar" />}
            <div className={`message-bubble ${ownMessage ? "message-sent" : "message-received"}`}>
              {ownMessage ? null : <strong className="message-sender">{message.senderName}</strong>}
              <p dir="auto">{message.body}</p>
              <small>{timeFormatter.format(new Date(message.createdAt))}</small>
            </div>
          </article>
        </div>;
      }) : <div className="empty-pattern"><span className="empty-pattern-icon"><Icon name="messages" size={22} /></span><strong>{t("No messages yet")}</strong><p>{t("Say hello to start the conversation.")}</p></div>}
    </div>
    <form className="message-composer" onSubmit={send}>
      <label className="visually-hidden" htmlFor={`composer-${applicationId ?? "thread"}`}>{t("Message")}</label>
      <textarea id={`composer-${applicationId ?? "thread"}`} value={body} onChange={(event) => setBody(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); } }} maxLength={2000} placeholder={placeholder ?? t("Write a message…")} dir="auto" rows={1} disabled={busy} required />
      <button className="primary-button message-send" type="submit" disabled={busy || !body.trim()} aria-label={t("Send message")}><Icon name="send" size={18} /><span>{busy ? t("Sending…") : t("Send")}</span></button>
    </form>
    <small className="message-hint">{t("Enter sends · Shift+Enter adds a line")}</small>
  </div>;
}
