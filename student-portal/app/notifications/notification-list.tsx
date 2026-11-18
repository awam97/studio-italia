"use client";

import { useState } from "react";

type NotificationItem = { id: string; title: string; message: string; read: boolean };

export default function NotificationList({ initialNotifications }: { initialNotifications: NotificationItem[] }) {
  const [notifications, setNotifications] = useState(initialNotifications);

  async function markRead(id: string) {
    const response = await fetch(`/api/notifications/${id}`, { method: "PATCH" });
    if (!response.ok) return;
    setNotifications((items) => items.map((item) => item.id === id ? { ...item, read: true } : item));
  }

  if (!notifications.length) return <p className="empty-state">No notifications yet.</p>;
  return <div>{notifications.map((notification) => <article className={`notification-item ${notification.read ? "read" : ""}`} key={notification.id}><i /><div><strong>{notification.title}</strong><p>{notification.message}</p></div>{notification.read ? <small>Read</small> : <button className="text-action" onClick={() => markRead(notification.id)}>Mark read</button>}</article>)}</div>;
}
