"use client";

import { useState } from "react";
import { useToast } from "../components/toast-provider";

type NotificationItem = { id: string; title: string; message: string; read: boolean };

export default function NotificationList({ initialNotifications }: { initialNotifications: NotificationItem[] }) {
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState(initialNotifications);

  async function markRead(id: string) {
    const response = await fetch(`/api/notifications/${id}`, { method: "PATCH" });
    if (!response.ok) { showToast("Could not mark the notification as read.", "error"); return; }
    setNotifications((items) => items.map((item) => item.id === id ? { ...item, read: true } : item));
    showToast("Notification marked as read.");
  }

  if (!notifications.length) return <p className="empty-state">No notifications yet.</p>;
  return <div>{notifications.map((notification) => <article className={`notification-item ${notification.read ? "read" : ""}`} key={notification.id}><i /><div><strong>{notification.title}</strong><p>{notification.message}</p></div>{notification.read ? <small>Read</small> : <button className="text-action" onClick={() => markRead(notification.id)}>Mark read</button>}</article>)}</div>;
}
