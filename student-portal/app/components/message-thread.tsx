"use client";

import { useEffect, useState } from "react";
import type { PortalMessage } from "../../lib/local-repository";
import { useToast } from "./toast-provider";
import UserAvatar from "./user-avatar";
import { getSupabaseBrowserClient } from "../../lib/supabase-browser";

export type MessageParticipant = { id: string; name: string; hasPhoto: boolean };

export default function MessageThread({ initialMessages, currentUserId, participants, applicationId, placeholder = "Write a message to your advisor…", onRead }: { initialMessages: PortalMessage[]; currentUserId: string; participants: MessageParticipant[]; applicationId?: string; placeholder?: string; onRead?: (messageIds: string[]) => void }) {
  const { showToast } = useToast();
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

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
          if (!firstPoll) showToast("New message received.");
          return [...current, ...newMessages].sort((left, right) => left.createdAt.localeCompare(right.createdAt));
        });
        firstPoll = false;
      } catch {
        // The existing conversation remains usable while a refresh is unavailable.
      }
    }
    const interval = window.setInterval(refreshMessages, 2000);
    return () => { active = false; window.clearInterval(interval); };
  }, [applicationId, showToast]);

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
          if (additions.length) showToast("New message received.");
          return additions.length ? [...current, ...additions].sort((left, right) => left.createdAt.localeCompare(right.createdAt)) : current;
        });
      }).catch(() => undefined);
    }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [applicationId, showToast]);

  useEffect(() => {
    const unread = initialMessages.filter((message) => message.recipientId === currentUserId && !message.read);
    if (!unread.length) return;
    void Promise.all(unread.map((message) => fetch(`/api/messages/${message.id}`, { method: "PATCH" })));
    setMessages((current) => current.map((message) => unread.some((item) => item.id === message.id) ? { ...message, read: true } : message));
    onRead?.(unread.map((message) => message.id));
  }, [currentUserId, initialMessages, onRead]);

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body, applicationId }) });
      const payload = (await response.json()) as { message?: PortalMessage; error?: string };
      if (!response.ok || !payload.message) { showToast(payload.error ?? "Message could not be sent.", "error"); return; }
      setMessages((current) => [...current, payload.message!]);
      setBody("");
      showToast("Message sent.");
    } catch { showToast("Unable to send the message. Check your connection and try again.", "error"); }
    finally { setBusy(false); }
  }

  return <div className="message-thread"><div className="message-history" aria-live="polite">{messages.length ? messages.map((message) => {
    const ownMessage = message.senderId === currentUserId;
    const sender = participants.find((person) => person.id === message.senderId) ?? { id: message.senderId, name: message.senderName, hasPhoto: false };
    return <article className={`message-entry ${ownMessage ? "message-entry-own" : ""}`} key={message.id}>
      <UserAvatar userId={sender.id} name={sender.name} hasPhoto={sender.hasPhoto} className="small-avatar message-entry-avatar" />
      <div className={`message-bubble ${ownMessage ? "message-sent" : "message-received"}`}><div className="message-meta"><strong>{ownMessage ? "You" : message.senderName}</strong><small>{new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(message.createdAt))}</small></div><p>{message.body}</p></div>
    </article>;
  }) : <p className="empty-state">No messages yet. Start the conversation with your advisor.</p>}</div><form className="message-composer" onSubmit={send}><textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={2000} placeholder={placeholder} rows={3} disabled={busy} required /><div><small>{body.length}/2000</small><button className="primary-button" type="submit" disabled={busy || !body.trim()}>{busy ? "Sending…" : "Send message"}</button></div></form></div>;
}
