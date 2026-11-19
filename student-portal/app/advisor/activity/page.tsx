import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

function formatDate(value: string) { return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value)); }
export default async function AdvisorActivityPage() {
  const session = await requireSession("advisor_admin");
  const [workspace, user] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Activity"><div className="portal-heading"><div><span className="portal-date">AUDIT TRAIL</span><h1>Recent activity</h1><p>Track the latest changes across student applications.</p></div></div>{workspace.auditLogs.length ? <section className="portal-card">{workspace.auditLogs.map((log) => <div className="activity-row" key={log.id}><span className="activity-dot" /><div><strong>{log.action.replaceAll("_", " ")}</strong><small>{log.entity} · {formatDate(log.createdAt)}</small></div></div>)}</section> : <EmptyStateCard eyebrow="AUDIT TRAIL" title="No activity recorded" description="Changes to applications, documents, messages, and payments will appear here." />}</PortalLayout>;
}
