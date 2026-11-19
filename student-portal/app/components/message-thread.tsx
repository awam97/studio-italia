"use client";

import { useEffect, useState } from "react";
import type { PortalMessage } from "../../lib/local-repository";
import { useToast } from "./toast-provider";

export default function MessageThread({ initialMessages, currentUserId, applicationId, placeholder = "Write a message to your advisor…", onRead }: { initialMessages: PortalMessage[]; currentUserId: string; applicationId?: string; placeholder?: string; onRead?: (messageIds: string[]) => void }) {
  const { showToast } = useToast();
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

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

  return <div className="message-thread"><div className="message-history" aria-live="polite">{messages.length ? messages.map((message) => <article className={`message-bubble ${message.senderId === currentUserId ? "message-sent" : "message-received"}`} key={message.id}><div className="message-meta"><strong>{message.senderId === currentUserId ? "You" : message.senderName}</strong><small>{new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(message.createdAt))}</small></div><p>{message.body}</p></article>) : <p className="empty-state">No messages yet. Start the conversation with your advisor.</p>}</div><form className="message-composer" onSubmit={send}><textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={2000} placeholder={placeholder} rows={3} disabled={busy} required /><div><small>{body.length}/2000</small><button className="primary-button" type="submit" disabled={busy || !body.trim()}>{busy ? "Sending…" : "Send message"}</button></div></form></div>;
}
