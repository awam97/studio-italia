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
import LanguageSwitch from "./language-switch";
import { getTranslator } from "../../lib/i18n/server";
import { translateNotification } from "../../lib/i18n/notification-text";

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

const searchPlaceholder = {
  student: "Search applications and messages",
  advisor: "Search students, universities and programmes",
  it_admin: "Search advisors",
} as const;

export default async function PortalLayout({ role, name, initials, active, children, counts = {}, notificationCount, applications = [], applicationId }: { role: PortalRole; name: string; initials: string; active: string; children: ReactNode; counts?: Record<string, number>; notificationCount?: number; applications?: LayoutApplication[]; applicationId?: string }) {
  const t = await getTranslator();
  const withApplication = (href: string) => role === "student" && applicationId ? `${href}?applicationId=${encodeURIComponent(applicationId)}` : href;
  const groups = portalNavigation[role].map((group) => ({ ...group, items: group.items.map((item) => ({ ...item, href: withApplication(item.href) })) }));
  const title = role === "student" ? t("Student portal") : role === "it_admin" ? t("IT administration") : t("Advisor workspace");
  const home = role === "student" ? "/student" : role === "it_admin" ? "/it-admin" : "/advisor";
  const accountRole = role === "student" ? t("Student") : role === "it_admin" ? t("IT administrator") : t("Advisor");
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
          {role === "student" ? <div className="portal-topbar-application"><ApplicationSwitcher applications={applications} applicationId={applicationId} /></div> : <strong className="portal-topbar-title">{t.dynamic(activeLabel)}</strong>}
          <GlobalSearch placeholder={t.dynamic(searchPlaceholder[role])} />
          <div className="portal-user">
            <details className="portal-notification-menu" data-dismiss-outside>
              <summary className="icon-button portal-bell" aria-label={unreadCount ? t("Open notifications, {count} unread", { count: unreadCount }) : t("Open notifications")}>
                <Icon name="bell" size={20} />
                {unreadCount ? <i aria-hidden="true" /> : null}
              </summary>
              <div className="portal-notification-panel" role="menu">
                <div className="portal-notification-heading"><strong>{t("Notifications")}</strong><a href="/notifications">{t("View all")}</a></div>
                {notificationData.items.length ? notificationData.items.map((notification) => <a className={`portal-notification-item ${notification.read ? "" : "unread"}`} href="/notifications" role="menuitem" key={notification.id}><span className="portal-notification-indicator" aria-hidden="true" /> <span><strong dir="auto">{translateNotification(t, notification).title}</strong><small dir="auto">{translateNotification(t, notification).message}</small></span></a>) : <p className="portal-notification-empty">{t("No notifications yet.")}</p>}
              </div>
            </details>
            <details className="portal-account-menu" data-dismiss-outside>
              <summary className="portal-account-trigger" aria-label={t("Open account menu for {name}", { name })}>
                <span className="avatar">{notificationData.avatarStorageKey ? <img className="portal-avatar-image" src="/api/profile/avatar" alt="" /> : initials}</span>
                <span className="portal-account-name">{name}</span>
                <Icon name="chevronDown" size={14} className="portal-account-chevron" />
              </summary>
              <div className="portal-account-panel" role="menu">
                <div className="portal-account-summary"><strong>{name}</strong><span className="chip chip-blue">{accountRole}</span></div>
                <a className="portal-account-link" href="/profile" role="menuitem"><Icon name="profile" size={16} />{t("Profile")}</a>
                <a className="portal-account-link" href="/notifications" role="menuitem"><Icon name="bell" size={16} />{t("Notifications")}{unreadCount ? <em>{unreadCount}</em> : null}</a>
                <LanguageSwitch className="portal-account-link portal-language" />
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
