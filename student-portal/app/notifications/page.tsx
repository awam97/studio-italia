import PortalLayout from "../components/portal-layout";
import EmptyStateCard from "../components/empty-state-card";
import NotificationList from "./notification-list";
import { getLocalUser, getUserNotifications } from "../../lib/local-repository";
import { requireSession } from "../../lib/session";

export default async function NotificationsPage() {
  const session = await requireSession();
  const [notifications, user] = await Promise.all([getUserNotifications(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "User";
  return <PortalLayout role={session.role === "student" ? "student" : "advisor"} name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Notifications"><div className="portal-heading"><div><span className="portal-date">ACTIVITY CENTER</span><h1>Notifications</h1><p>Updates about your application and next actions.</p></div></div>{notifications.length ? <section className="portal-card notification-list"><NotificationList initialNotifications={notifications} /></section> : <EmptyStateCard eyebrow="ACTIVITY CENTER" title="No notifications yet" description="Updates about your application, documents, appointments, and payments will appear here." />}</PortalLayout>;
}
