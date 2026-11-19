import type { ReactNode } from "react";
import PortalLogout from "../portal-logout";
import { getUserNotifications } from "../../lib/local-repository";
import { getAuthenticatedSession } from "../../lib/session";

type PortalRole = "student" | "advisor";

const studentNavigation = [
  ["Overview", "/student", "⌂"],
  ["My journey", "/student/journey", "◌"],
  ["Documents", "/student/documents", "▣"],
  ["Appointments", "/student/appointments", "◷"],
  ["Payments", "/student/payments", "€"],
  ["Messages", "/student/messages", "♧"],
] as const;

const advisorNavigation = [
  ["Overview", "/advisor", "⌂"],
  ["Students", "/advisor/students", "♙"],
  ["Documents", "/advisor/documents", "▣"],
  ["Appointments", "/advisor/appointments", "◷"],
  ["Messages", "/advisor/messages", "✉"],
  ["Activity", "/advisor/activity", "◌"],
] as const;

async function getUnreadNotificationCount() {
  try {
    const session = await getAuthenticatedSession();
    if (!session) return 0;
    const notifications = await getUserNotifications(session.userId);
    return notifications.filter((notification) => !notification.read).length;
  } catch {
    return 0;
  }
}

export default async function PortalLayout({ role, name, initials, active, children, counts = {}, notificationCount }: { role: PortalRole; name: string; initials: string; active: string; children: ReactNode; counts?: Record<string, number>; notificationCount?: number }) {
  const navigation = role === "student" ? studentNavigation : advisorNavigation;
  const title = role === "student" ? "student portal" : "advisor workspace";
  const home = role === "student" ? "/student" : "/advisor";
  const accountRole = role === "student" ? "Student" : "Advisor / Consultant — Admin";
  const unreadCount = notificationCount ?? await getUnreadNotificationCount();
  return (
    <main className={`portal-shell ${role === "advisor" ? "advisor-shell" : ""}`}>
      <aside className="portal-sidebar">
        <div className="portal-brand"><a className="portal-logo-link" href={home} aria-label="Studio in Italia home"><img className="portal-logo" src="/Studio-in-Italia-White.png" alt="Studio in Italia" /></a></div>
        <nav className="portal-nav" aria-label={`${title} navigation`}>
          {navigation.map(([label, href, icon]) => <a className={active === label ? "active" : ""} href={href} key={label}>{icon} <span>{label}</span>{counts[label] ? <em>{counts[label]}</em> : null}</a>)}
        </nav>
        <div className="portal-sidebar-footer">
          <p className="portal-help">Need help?<br /><a href="mailto:support@studio-italia.local">Contact support →</a></p>
          <footer className="portal-footer">© 2026 Studio Italia</footer>
        </div>
      </aside>
      <section className="portal-main">
        <header className="portal-topbar">
          <span className="portal-crumb">{title} <b>/</b> <strong>{active}</strong></span>
          <div className="portal-user">
            <a className="notification" href="/notifications" aria-label={unreadCount ? `View notifications, ${unreadCount} unread` : "View notifications"}>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 10h18c0-3-3-3-3-10" /><path d="M10 21h4" /></svg>
              {unreadCount ? <i aria-hidden="true" /> : null}
            </a>
            <details className="portal-account-menu">
              <summary className="portal-account-trigger" aria-label={`Open account menu for ${name}`}>
                <span className="avatar">{initials}</span>
                <span className="portal-account-name">{name}</span>
                <span className="portal-account-chevron" aria-hidden="true">⌄</span>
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
