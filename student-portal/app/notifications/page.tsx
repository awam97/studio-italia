import PortalLayout from "../components/portal-layout";
import EmptyStateCard from "../components/empty-state-card";
import NotificationList from "./notification-list";
import { getLocalUser, getUserNotifications } from "../../lib/local-repository";
import { initialsOf } from "../../lib/phase-display";
import { requireSession } from "../../lib/session";
import { getTranslator } from "../../lib/i18n/server";

export default async function NotificationsPage() {
  const session = await requireSession();
  const t = await getTranslator();
  const [notifications, user] = await Promise.all([getUserNotifications(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? t("User");
  const role = session.role === "student" ? "student" : session.role === "it_admin" ? "it_admin" : "advisor";
  return <PortalLayout role={role} name={name} initials={initialsOf(name)} active="Notifications">
    <div className="portal-heading"><h1>{t("Notifications")}</h1></div>
    {notifications.length ? <NotificationList role={role} initialNotifications={notifications.map(({ id, title, message, read, relatedType, createdAt }) => ({ id, title, message, read, relatedType, createdAt }))} /> : <EmptyStateCard icon="bell" title={t("No notifications yet")} description={t("Updates about applications, documents, appointments and payments will appear here.")} />}
  </PortalLayout>;
}
