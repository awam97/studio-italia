import PortalLayout from "../../components/portal-layout";
import { getItAdminAdvisors, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import AdvisorForm from "./advisor-form";

export default async function ItAdminAdvisorsPage() {
  const session = await requireSession("it_admin");
  const [user, advisors] = await Promise.all([getLocalUser(session.userId), getItAdminAdvisors()]);
  return <PortalLayout role="it_admin" name={user?.name ?? "IT Administrator"} initials="IT" active="Advisors"><div className="portal-heading"><div><span className="portal-date">ACCOUNT MANAGEMENT</span><h1>Advisor accounts</h1><p>Create advisor accounts and give them the default phase template.</p></div><span className="status-pill">{advisors.length} advisor{advisors.length === 1 ? "" : "s"}</span></div><AdvisorForm /><section className="portal-card"><span className="phase-eyebrow">ADVISOR DIRECTORY</span><h2>Advisor management</h2>{advisors.length ? <div className="admin-advisor-list">{advisors.map((advisor) => <div className="admin-advisor-row" key={advisor.id}><div><strong>{advisor.name}</strong><small>{advisor.email}</small></div><span>Advisor account</span></div>)}</div> : <p className="empty-state">No advisor accounts yet.</p>}</section></PortalLayout>;
}
