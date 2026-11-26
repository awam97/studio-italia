import type { ReactNode } from "react";
import PortalLogout from "../portal-logout";
import PortalSidebar from "./portal-sidebar";
import GlobalSearch from "./global-search";
import ApplicationSwitcher from "./application-switcher";
import Icon from "./portal-icon";
import { mobileTabs, portalNavigation, type PortalRole } from "./portal-navigation";
import { getLocalUser, getStudentOverview, getUnreadMessageCount, getUserNotifications } from "../../lib/local-repository";
import { getAuthenticatedSession } from "../../lib/session";
import CloseDropdownsOutside from "./close-dropdowns-outside";

type LayoutApplication = { id: string; title: string; status: string; progress: number };

async function getNotificationMenuData() {
  try {
    const session = await getAuthenticatedSession();
    if (!session) return { items: [], unreadCount: 0, unreadMessageCount: 0, avatarStorageKey: undefined, userId: undefined };
    const [notifications, user, unreadMessageCount] = await Promise.all([getUserNotifications(session.userId), getLocalUser(session.userId), getUnreadMessageCount(session.userId)]);
    return { items: notifications.slice(0, 5), unreadCount: notifications.filter((notification) => !notification.read).length, unreadMessageCount, avatarStorageKey: user?.avatarStorageKey, userId: session.userId };
  } catch {
    return { items: [], unreadCount: 0, unreadMessageCount: 0, avatarStorageKey: undefined, userId: undefined };
  }
}

const searchPlaceholder: Record<PortalRole, string> = {
  student: "Search universities and programmes",
  advisor: "Search students, universities and programmes",
  it_admin: "Search advisors",
};

export default async function PortalLayout({ role, name, initials, active, children, counts = {}, notificationCount, applications = [], applicationId }: { role: PortalRole; name: string; initials: string; active: string; children: ReactNode; counts?: Record<string, number>; notificationCount?: number; applications?: LayoutApplication[]; applicationId?: string }) {
  const withApplication = (href: string) => role === "student" && applicationId ? `${href}?applicationId=${encodeURIComponent(applicationId)}` : href;
  const groups = portalNavigation[role].map((group) => ({ ...group, items: group.items.map((item) => ({ ...item, href: withApplication(item.href) })) }));
  const title = role === "student" ? "Student portal" : role === "it_admin" ? "IT administration" : "Advisor workspace";
  const home = role === "student" ? "/student" : role === "it_admin" ? "/it-admin" : "/advisor";
  const accountRole = role === "student" ? "Student" : role === "it_admin" ? "IT administrator" : "Advisor";
  const notificationData = await getNotificationMenuData();
  if (role === "student" && !applications.length && notificationData.userId) {
    // Pages that don't load the student's applications still get the switcher in the top bar.
    const overview = await getStudentOverview(notificationData.userId).catch(() => null);
    if (overview) { applications = overview.applications; applicationId ??= overview.application?.id; }
  }
  const unreadCount = notificationCount ?? notificationData.unreadCount;
  const sidebarCounts = { ...counts, Messages: notificationData.unreadMessageCount };
  const activeLabel = groups.flatMap((group) => group.items).find((item) => item.label === active || item.aliases?.includes(active))?.label ?? active;

  return (
    <div className={`portal-shell portal-role-${role.replace("_", "-")}`}>
      <CloseDropdownsOutside />
      <PortalSidebar home={home} title={title} active={active} groups={groups} tabs={mobileTabs[role]} counts={sidebarCounts} notificationCount={unreadCount} />
      <div className="portal-main">
        <header className="portal-topbar">
          {role === "student" ? <div className="portal-topbar-application"><ApplicationSwitcher applications={applications} applicationId={applicationId} /></div> : <strong className="portal-topbar-title">{activeLabel}</strong>}
          <GlobalSearch placeholder={searchPlaceholder[role]} />
          <div className="portal-user">
            <details className="portal-notification-menu" data-dismiss-outside>
              <summary className="icon-button portal-bell" aria-label={unreadCount ? `Open notifications, ${unreadCount} unread` : "Open notifications"}>
                <Icon name="bell" size={20} />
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
                <Icon name="chevronDown" size={14} className="portal-account-chevron" />
              </summary>
              <div className="portal-account-panel" role="menu">
                <div className="portal-account-summary"><strong>{name}</strong><span className="chip chip-blue">{accountRole}</span></div>
                <a className="portal-account-link" href="/profile" role="menuitem"><Icon name="profile" size={16} />Profile</a>
                <a className="portal-account-link" href="/notifications" role="menuitem"><Icon name="bell" size={16} />Notifications{unreadCount ? <em>{unreadCount}</em> : null}</a>
                <div className="portal-account-action"><PortalLogout /></div>
              </div>
            </details>
          </div>
        </header>
        <main className="portal-content" id="main">{children}</main>
      </div>
    </div>
  );
}
