import type { ReactNode } from "react";
import PortalLogout from "../portal-logout";
import PortalSidebar from "./portal-sidebar";
import ChevronDownIcon from "./chevron-down-icon";
import { getLocalUser, getUnreadMessageCount, getUserNotifications } from "../../lib/local-repository";
import { getAuthenticatedSession } from "../../lib/session";
import StudentGuide from "./student-guide";
import AdvisorGuide, { type AdvisorGuideProps } from "./advisor-guide";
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
        {role === "student" && active !== "Overview" ? <div className="student-view-layout"><div className="student-view-main">{children}</div><StudentGuide {...getStudentGuide(active)} /></div> : role === "advisor" && active !== "Overview" ? <div className="advisor-view-layout"><div className="advisor-view-main">{children}</div><AdvisorGuide {...getAdvisorGuide(active)} /></div> : children}
      </section>
    </main>
  );
}

function getStudentGuide(active: string) {
  const guides: Record<string, { title: string; description: string; steps: string[]; actionHref?: string; actionLabel?: string }> = {
    Overview: { title: "Your overview", description: "Use this dashboard to see what needs your attention today.", steps: ["Check your current phase and progress.", "Upload requested documents as soon as they are ready.", "Review messages and appointments from your advisor."], actionHref: "/student/journey", actionLabel: "View my journey" },
    Applications: { title: "Managing applications", description: "Each application is an independent study plan.", steps: ["Complete the destination and study details.", "Use the sidebar switcher to move between applications.", "Open an application to follow its journey, documents, calls, and payments."], actionHref: "/student/applications/new", actionLabel: "Start another application" },
    "My journey": { title: "How your journey works", description: "Your advisor moves you through standard phases in order.", steps: ["The highlighted phase is your current next step.", "Complete its documents or payment when requested.", "Contact your advisor if anything is unclear."], actionHref: "/student/messages", actionLabel: "Message advisor" },
    Documents: { title: "Your document checklist", description: "Keep your requested documents clear, current, and easy to review.", steps: ["Click the upload area to choose a PDF, JPG, or PNG.", "Your advisor reviews every submission.", "Approved documents are kept in your record and cannot be deleted."], actionHref: "/student/messages", actionLabel: "Ask your advisor" },
    Appointments: { title: "Booking a call", description: "Choose an available 30-minute slot in your advisor's calendar.", steps: ["Move through the calendar to find a suitable date.", "Blocked or already booked slots cannot be selected.", "Your confirmed call appears in your schedule."], actionHref: "/student/messages", actionLabel: "Message advisor" },
    Payments: { title: "Payments and activation", description: "A phase becomes active after its payment is confirmed.", steps: ["Your advisor configures the phase price.", "Review the phase scope before checkout.", "Confirmed payments stay in your transaction history."], actionHref: "/student/journey", actionLabel: "View my journey" },
    Messages: { title: "Messaging your advisor", description: "Keep questions and updates in one secure conversation.", steps: ["Send a message whenever you need clarification.", "Unread messages appear with a badge in the sidebar.", "Your advisor's latest reply is also shown in notifications."], actionHref: "/student/appointments", actionLabel: "Book a call" },
  };
  return guides[active] ?? guides.Overview;
}

function getAdvisorGuide(active: string) {
  const guides: Record<string, AdvisorGuideProps> = {
    Overview: { title: "Advisor overview", description: "Keep the student pipeline moving with a clear view of your priorities.", steps: ["Review students needing action.", "Check upcoming appointments and unread messages.", "Open the relevant workspace to complete the next task."] },
    Students: { title: "Managing students", description: "Use the workflow to track every assigned student and application.", steps: ["Drag a student to the phase that reflects their current progress.", "Review documents and messages before moving phases.", "Newly assigned students appear below the workflow." ] },
    Phases: { title: "Managing phases", description: "Standard phases apply consistently across student applications.", steps: ["Maintain the standard phase order.", "Set pricing before the student reaches payment.", "Move one student at a time to their active phase." ] },
    Payments: { title: "Managing payments", description: "Review payment status and maintain a reliable transaction record.", steps: ["Check the student and application before editing.", "Keep confirmed Stripe payments in history.", "Use unpaid or test records for corrections when needed." ] },
    Documents: { title: "Reviewing documents", description: "Help students complete their checklist with clear review decisions.", steps: ["Open pending documents and verify the file.", "Approve valid documents or reject them with a useful note.", "Request missing documents from the relevant application." ] },
    Appointments: { title: "Managing availability", description: "Keep your calendar accurate so students only book genuine availability.", steps: ["Use 30-minute slots from 09:00 to 18:00.", "Block unavailable times before students book.", "Review upcoming calls and cancellations." ] },
    Messages: { title: "Supporting students", description: "Conversations are grouped by student so the full context stays together.", steps: ["Select a conversation from the inbox.", "Reply with the next concrete action for the student.", "Unread messages remain visible with a badge until reviewed." ] },
    Activity: { title: "Following activity", description: "Use the activity feed to understand important changes across assigned work.", steps: ["Review recent phase, document, and payment events.", "Use the related workspace to investigate details.", "Keep student communication inside the portal." ] },
  };
  return guides[active] ?? guides.Overview;
}
