import type { ReactNode } from "react";
import PortalLogout from "../portal-logout";
import PortalSidebar from "./portal-sidebar";
import ChevronDownIcon from "./chevron-down-icon";
import { getLocalUser, getUnreadMessageCount, getUserNotifications } from "../../lib/local-repository";
import { getAuthenticatedSession } from "../../lib/session";
import CloseDropdownsOutside from "./close-dropdowns-outside";

type PortalRole = "student" | "advisor" | "it_admin";
type LayoutApplication = { id: string; title: string; status: string; progress: number };

const studentNavigation = [
  ["Overview", "/student", "⌂"],
  ["Applications", "/student/applications", "▤"],
  ["Study destinations", "/student/destinations", "⌖"],
  ["My journey", "/student/journey", "◌"],
  ["Documents", "/student/documents", "▣"],
  ["Appointments", "/student/appointments", "◷"],
  ["Payments", "/student/payments", "€"],
  ["Messages", "/student/messages", "♧"],
] as const;

const advisorNavigation = [
  ["Overview", "/advisor", "⌂"],
  ["Students", "/advisor/students", "♙"],
  ["Study destinations", "/advisor/destinations", "⌖"],
  ["Phases", "/advisor/phases", "◒"],
  ["Payments", "/advisor/payments", "€"],
  ["Documents", "/advisor/documents", "▣"],
  ["Appointments", "/advisor/appointments", "◷"],
  ["Messages", "/advisor/messages", "✉"],
  ["Activity", "/advisor/activity", "◌"],
] as const;

const adminNavigation = [
  ["Overview", "/it-admin", "⌂"],
  ["Advisors", "/it-admin/advisors", "♙"],
  ["Messages", "/it-admin/messages", "✉"],
  ["Settings", "/it-admin/settings", "⚙"],
  ["Support requests", "/it-admin/support", "✉"],
] as const;

async function getNotificationMenuData() {
  try {
    const session = await getAuthenticatedSession();
    if (!session) return { items: [], unreadCount: 0, unreadMessageCount: 0, avatarStorageKey: undefined };
    const [notifications, user, unreadMessageCount] = await Promise.all([getUserNotifications(session.userId), getLocalUser(session.userId), getUnreadMessageCount(session.userId)]);
    return { items: notifications.slice(0, 4), unreadCount: notifications.filter((notification) => !notification.read).length, unreadMessageCount, avatarStorageKey: user?.avatarStorageKey };
  } catch {
    return { items: [], unreadCount: 0, unreadMessageCount: 0, avatarStorageKey: undefined };
  }
}

export default async function PortalLayout({ role, name, initials, active, children, counts = {}, notificationCount, applications = [], applicationId }: { role: PortalRole; name: string; initials: string; active: string; children: ReactNode; counts?: Record<string, number>; notificationCount?: number; applications?: LayoutApplication[]; applicationId?: string }) {
  const navigation = role === "student" && applicationId ? studentNavigation.map(([label, href, icon]) => [label, `${href}?applicationId=${encodeURIComponent(applicationId)}`, icon] as const) : role === "student" ? studentNavigation : role === "it_admin" ? adminNavigation : advisorNavigation;
  const title = role === "student" ? "student portal" : role === "it_admin" ? "IT administration" : "advisor workspace";
  const home = role === "student" ? "/student" : role === "it_admin" ? "/it-admin" : "/advisor";
  const accountRole = role === "student" ? "Student" : role === "it_admin" ? "IT Administrator" : "Advisor / Consultant — Admin";
  const notificationData = await getNotificationMenuData();
  const unreadCount = notificationCount ?? notificationData.unreadCount;
  const sidebarCounts = { ...counts, Messages: notificationData.unreadMessageCount };
  return (
    <main className={`portal-shell ${role === "advisor" ? "advisor-shell" : ""}`}>
      <CloseDropdownsOutside />
      <PortalSidebar home={home} title={title} active={active} navigation={navigation} counts={sidebarCounts} applications={role === "student" ? applications : undefined} applicationId={applicationId} />
      <section className="portal-main">
        <header className="portal-topbar">
          <span className="portal-crumb">{title} <b>/</b> <strong>{active}</strong></span>
          <div className="portal-user">
            <details className="portal-notification-menu" data-dismiss-outside>
              <summary className="notification" aria-label={unreadCount ? `Open notifications, ${unreadCount} unread` : "Open notifications"}>
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 10h18c0-3-3-3-3-10" /><path d="M10 21h4" /></svg>
                {unreadCount ? <i aria-hidden="true" /> : null}
              </summary>
              <div className="portal-notification-panel" role="menu">
                <div className="portal-notification-heading"><strong>Notifications</strong><a href="/notifications">View all</a></div>
                {notificationData.items.length ? notificationData.items.map((notification) => <a className={`portal-notification-item ${notification.read ? "" : "unread"}`} href="/notifications" role="menuitem" key={notification.id}><span className="portal-notification-indicator" aria-hidden="true" /> <span><strong>{notification.title}</strong><small>{notification.message}</small></span></a>) : <p className="portal-notification-empty">No notifications yet.</p>}
              </div>
            </details>
            <details className="portal-account-menu" data-dismiss-outside>
              <summary className="portal-account-trigger" aria-label={`Open account menu for ${name}`}>
                <span className="avatar">{notificationData.avatarStorageKey ? <img className="portal-avatar-image" src="/api/profile/avatar" alt="" /> : initials}</span>
                <span className="portal-account-name">{name}</span>
                <ChevronDownIcon className="portal-account-chevron" />
              </summary>
              <div className="portal-account-panel" role="menu">
                <div className="portal-account-summary"><strong>{name}</strong><small>{accountRole}</small></div>
                <a className="portal-account-link" href="/profile" role="menuitem">Profile</a>
                <div className="portal-account-action"><PortalLogout /></div>
              </div>
            </details>
          </div>
        </header>
        {children}
      </section>
    </main>
  );
}

