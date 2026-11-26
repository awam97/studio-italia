import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import UserAvatar from "../../components/user-avatar";
import Icon from "../../components/portal-icon";
import { getItAdminAdvisors, getLocalUser } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";
import AdvisorForm from "./advisor-form";

const created = (iso: string) => iso ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Rome" }).format(new Date(iso)) : "—";

export default async function ItAdminAdvisorsPage() {
  const session = await requireSession("it_admin");
  const [user, advisors] = await Promise.all([getLocalUser(session.userId), getItAdminAdvisors()]);
  const name = user?.name ?? "IT Administrator";
  return <PortalLayout role="it_admin" name={name} initials={initialsOf(name)} active="Advisors">
    <div className="portal-heading"><div><h1>Advisors</h1><p>{advisors.length} advisor account{advisors.length === 1 ? "" : "s"}.</p></div><div className="page-actions"><AdvisorForm /></div></div>
    {advisors.length ? <section className="portal-card table-card">
      <table className="data-table admin-advisor-table">
        <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Students</th><th scope="col">Created</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{advisors.map((advisor) => <tr key={advisor.id}>
          <td><a className="admin-advisor-name" href={`/it-admin/advisors/${advisor.id}`}><UserAvatar userId={advisor.id} name={advisor.name} hasPhoto={Boolean(advisor.avatarStorageKey)} className="avatar small-avatar" /><strong>{advisor.name}</strong></a></td>
          <td className="muted-cell">{advisor.email}</td>
          <td>{advisor.studentCount}</td>
          <td className="muted-cell">{created(advisor.createdAt)}</td>
          <td className="action-cell"><a className="text-link" href={`/it-admin/advisors/${advisor.id}`}>Edit<Icon name="chevronRight" size={14} /></a></td>
        </tr>)}</tbody>
      </table>
    </section> : <EmptyStateCard icon="students" title="No advisor accounts yet" description="Add the first advisor so students can be assigned to them." />}
  </PortalLayout>;
}
