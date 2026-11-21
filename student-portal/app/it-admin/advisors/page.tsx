import PortalLayout from "../../components/portal-layout";
import { getItAdminAdvisors, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import AdvisorForm from "./advisor-form";
import UserAvatar from "../../components/user-avatar";
import AdvisorDeleteButton from "./advisor-delete-button";

export default async function ItAdminAdvisorsPage() {
  const session = await requireSession("it_admin");
  const [user, advisors] = await Promise.all([getLocalUser(session.userId), getItAdminAdvisors()]);
  return <PortalLayout role="it_admin" name={user?.name ?? "IT Administrator"} initials="IT" active="Advisors"><div className="portal-heading"><div><span className="portal-date">ACCOUNT MANAGEMENT</span><h1>Advisor accounts</h1><p>Create advisor accounts and give them the default phase template.</p></div><div className="portal-heading-actions"><AdvisorForm /><span className="status-pill">{advisors.length} advisor{advisors.length === 1 ? "" : "s"}</span></div></div><section className="portal-card"><div className="card-heading"><div><span className="phase-eyebrow">ADVISOR DIRECTORY</span><h2>Advisor management</h2></div></div>{advisors.length ? <div className="standard-card-grid admin-advisor-grid">{advisors.map((advisor) => <article className="standard-entity-card admin-advisor-card" key={advisor.id}><UserAvatar userId={advisor.id} name={advisor.name} hasPhoto={Boolean(advisor.avatarStorageKey)} className="admin-advisor-avatar" /><strong>{advisor.name}</strong><small>{advisor.email}</small><div className="admin-advisor-actions"><a className="secondary-button" href={`/it-admin/advisors/${advisor.id}`}>Edit profile</a><AdvisorDeleteButton advisorId={advisor.id} /></div></article>)}</div> : <p className="empty-state">No advisor accounts yet.</p>}</section></PortalLayout>;
}
