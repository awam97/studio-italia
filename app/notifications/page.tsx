import { getUserNotifications } from "../../lib/local-repository";
import { requireSession } from "../../lib/session";

export default async function NotificationsPage() {
  const session = await requireSession();
  const notifications = await getUserNotifications(session.userId);
  return <main className="portal-shell"><aside className="portal-sidebar"><div className="portal-brand"><div className="portal-mark">S</div><div><strong>studio italia</strong><small>notifications</small></div></div><nav className="portal-nav"><a href={session.role === "student" ? "/student" : "/advisor"}>← <span>Back to workspace</span></a></nav></aside><section className="portal-main"><header className="portal-topbar"><span className="portal-crumb">Portal <b>/</b> <strong>Notifications</strong></span><a className="text-action" href={session.role === "student" ? "/student" : "/advisor"}>Return to dashboard</a></header><div className="portal-heading"><div><span className="portal-date">ACTIVITY CENTER</span><h1>Notifications</h1><p>Updates about your application and next actions.</p></div></div><section className="portal-card notification-list">{notifications.length ? notifications.map((notification) => <article className={`notification-item ${notification.read ? "read" : ""}`} key={notification.id}><i /><div><strong>{notification.title}</strong><p>{notification.message}</p></div><small>{notification.read ? "Read" : "New"}</small></article>) : <p className="empty-state">No notifications yet.</p>}</section></section></main>;
}
