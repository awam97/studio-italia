"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "../components/toast-provider";
import Icon, { type IconName } from "../components/portal-icon";
import { useT } from "../components/i18n-provider";
import { translateNotification } from "../../lib/i18n/notification-text";

type NotificationItem = { id: string; title: string; message: string; read: boolean; relatedType?: string; createdAt?: string };
type Kind = { icon: IconName; label: "Open documents" | "Open payments" | "Open messages" | "Open calendar" | "Open application"; href: Record<"student" | "advisor" | "it_admin", string> };

const kinds: Record<string, Kind> = {
  document: { icon: "documents", label: "Open documents", href: { student: "/student/documents", advisor: "/advisor/documents", it_admin: "/it-admin" } },
  payment: { icon: "payments", label: "Open payments", href: { student: "/student/payments", advisor: "/advisor/payments", it_admin: "/it-admin" } },
  message: { icon: "messages", label: "Open messages", href: { student: "/student/messages", advisor: "/advisor/messages", it_admin: "/it-admin/messages" } },
  appointment: { icon: "appointments", label: "Open calendar", href: { student: "/student/appointments", advisor: "/advisor/appointments", it_admin: "/it-admin" } },
  application: { icon: "journey", label: "Open application", href: { student: "/student/journey", advisor: "/advisor/students", it_admin: "/it-admin" } },
};

function kindOf(item: NotificationItem): Kind | undefined {
  const text = `${item.relatedType ?? ""} ${item.title}`.toLowerCase();
  if (/message/.test(text)) return kinds.message;
  if (/document|upload|file/.test(text)) return kinds.document;
  if (/payment|price|paid|refund/.test(text)) return kinds.payment;
  if (/appointment|call|booked/.test(text)) return kinds.appointment;
  if (/application|phase/.test(text)) return kinds.application;
  return undefined;
}

// Turns a Google Meet link inside a notification into a link that opens the call.
function MessageText({ text }: { text: string }) {
  const match = text.match(/https:\/\/meet\.google\.com\/[a-z0-9-]+/i);
  if (!match || match.index === undefined) return <>{text}</>;
  return <>{text.slice(0, match.index)}<a href={match[0]} target="_blank" rel="noopener noreferrer">{match[0]}</a>{text.slice(match.index + match[0].length)}</>;
}

export default function NotificationList({ initialNotifications, role }: { initialNotifications: NotificationItem[]; role: "student" | "advisor" | "it_admin" }) {
  const router = useRouter();
  const { showToast } = useToast();
  const t = useT();
  const [notifications, setNotifications] = useState(initialNotifications);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [busy, setBusy] = useState(false);
  const unread = notifications.filter((item) => !item.read);
  const visible = useMemo(() => filter === "unread" ? notifications.filter((item) => !item.read) : notifications, [filter, notifications]);

  async function markRead(ids: string[]) {
    if (!ids.length) return;
    setBusy(true);
    try {
      const results = await Promise.all(ids.map((id) => fetch(`/api/notifications/${encodeURIComponent(id)}`, { method: "PATCH" }).then((response) => response.ok ? id : null).catch(() => null)));
      const done = new Set(results.filter(Boolean) as string[]);
      setNotifications((items) => items.map((item) => done.has(item.id) ? { ...item, read: true } : item));
      if (done.size < ids.length) showToast(t("Some notifications could not be marked as read."), "error");
      else if (ids.length > 1) showToast(t("All notifications marked as read."));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="notification-toolbar">
      <div className="segmented" role="tablist" aria-label={t("Filter notifications")}>
        <button type="button" role="tab" aria-selected={filter === "all"} className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>{t("All")}</button>
        <button type="button" role="tab" aria-selected={filter === "unread"} className={filter === "unread" ? "active" : ""} onClick={() => setFilter("unread")}>{t("Unread")}{unread.length ? ` · ${unread.length}` : ""}</button>
      </div>
      <button className="secondary-button" type="button" disabled={busy || !unread.length} onClick={() => markRead(unread.map((item) => item.id))}><Icon name="check" size={16} />{t("Mark all as read")}</button>
    </div>
    <section className="portal-card notification-list">
      {visible.length ? <ul>{visible.map((notification) => {
        const kind = kindOf(notification);
        const shown = translateNotification(t, notification);
        return <li className={notification.read ? "" : "unread"} key={notification.id}>
          <span className={`today-icon ${notification.read ? "tone-grey" : "tone-blue"}`}><Icon name={kind?.icon ?? "bell"} size={18} /></span>
          <div className="notification-copy">
            <strong dir="auto">{shown.title}</strong>
            <p dir="auto"><MessageText text={shown.message} /></p>
            <div className="notification-actions">
              {kind ? <a className="text-link" href={kind.href[role]} onClick={() => { if (!notification.read) void markRead([notification.id]); }}>{t(kind.label)}</a> : null}
              {!notification.read ? <button className="text-action" type="button" disabled={busy} onClick={() => markRead([notification.id])}>{t("Mark as read")}</button> : null}
            </div>
          </div>
          {notification.createdAt ? <time dateTime={notification.createdAt}>{t.date(notification.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" })}</time> : null}
          {!notification.read ? <i className="messages-unread-dot" aria-label={t("Unread")} /> : null}
        </li>;
      })}</ul> : <p className="muted-line notification-empty">{filter === "unread" ? t("You have read everything.") : t("No notifications yet.")}</p>}
    </section>
  </>;
}
