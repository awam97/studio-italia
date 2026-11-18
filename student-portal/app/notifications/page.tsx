import { getUserNotifications } from "../../lib/local-repository";
import { requireSession } from "../../lib/session";
import NotificationList from "./notification-list";

export default async function NotificationsPage() {
  const session = await requireSession();
  const notifications = await getUserNotifications(session.userId);
  return <main className="portal-shell"><aside className="portal-sidebar"><div className="portal-brand"><div className="portal-mark">S</div><div><strong>studio italia</strong><small>notifications</small></div></div><nav className="portal-nav"><a href={session.role === "student" ? "/student" : "/advisor"}>← <span>Back to workspace</span></a></nav></aside><section className="portal-main"><header className="portal-topbar"><span className="portal-crumb">Portal <b>/</b> <strong>Notifications</strong></span><a className="text-action" href={session.role === "student" ? "/student" : "/advisor"}>Return to dashboard</a></header><div className="portal-heading"><div><span className="portal-date">ACTIVITY CENTER</span><h1>Notifications</h1><p>Updates about your application and next actions.</p></div></div><section className="portal-card notification-list"><NotificationList initialNotifications={notifications} /></section></section></main>;
}
