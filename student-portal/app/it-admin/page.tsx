import PortalLayout from "../components/portal-layout";
import { getLocalUser, readLocalData } from "../../lib/local-repository";
import { requireSession } from "../../lib/session";

export default async function ItAdminPage() {
  const session = await requireSession("it_admin");
  const [user, data] = await Promise.all([getLocalUser(session.userId), readLocalData()]);
  const students = data.users.filter((item) => item.role === "student").length;
  const advisors = data.users.filter((item) => item.role === "advisor_admin").length;
  const activeApplications = data.applications.filter((item) => item.status === "IN_PROGRESS").length;
  const pendingDocuments = data.documents.filter((item) => item.status === "PENDING_REVIEW" || item.status === "REQUIRED").length;
  return <PortalLayout role="it_admin" name={user?.name ?? "IT Administrator"} initials="IT" active="Overview">
    <div className="portal-heading"><div><span className="portal-date">PORTAL OPERATIONS</span><h1>IT administration</h1><p>Monitor the platform and manage its general configuration.</p></div><span className="status-pill">System online</span></div>
    <section className="admin-stat-grid">{[["Students", students, "/advisor/students"], ["Advisors", advisors, "/advisor"], ["Active applications", activeApplications, "/advisor"], ["Pending documents", pendingDocuments, "/advisor/documents"]].map(([label, value, href]) => <a className="portal-card admin-stat-card" href={href as string} key={label as string}><span>{label}</span><strong>{value}</strong><small>View details →</small></a>)}</section>
    <section className="admin-card-grid"><article className="portal-card"><span className="phase-eyebrow">QUICK CONFIGURATION</span><h2>General settings</h2><p>Control the portal name, support email, timezone, and registration availability.</p><a className="secondary-button" href="/it-admin/settings">Open settings →</a></article><article className="portal-card"><span className="phase-eyebrow">INBOX</span><h2>Support requests</h2><p>Review technical issues and requests submitted by students or advisors.</p><a className="secondary-button" href="/it-admin/support">Open support inbox →</a></article></section>
  </PortalLayout>;
}
