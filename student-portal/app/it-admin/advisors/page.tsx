import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import UserAvatar from "../../components/user-avatar";
import Icon from "../../components/portal-icon";
import { getItAdminAdvisors, getLocalUser } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";
import AdvisorForm from "./advisor-form";


export default async function ItAdminAdvisorsPage() {
  const session = await requireSession("it_admin");
  const t = await getTranslator();
  const created = (iso: string) => iso ? t.date(iso, { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Rome" }) : "—";
  const [user, advisors] = await Promise.all([getLocalUser(session.userId), getItAdminAdvisors()]);
  const name = user?.name ?? t("IT Administrator");
  return <PortalLayout role="it_admin" name={name} initials={initialsOf(name)} active="Advisors">
    <div className="portal-heading"><h1>{t("Advisors")}</h1><div className="page-actions"><AdvisorForm /></div></div>
    {advisors.length ? <section className="portal-card table-card">
      <table className="data-table admin-advisor-table">
        <thead><tr><th scope="col">{t("Name")}</th><th scope="col">{t("Email")}</th><th scope="col">{t("Students")}</th><th scope="col">{t("Created")}</th><th scope="col"><span className="sr-only">{t("Actions")}</span></th></tr></thead>
        <tbody>{advisors.map((advisor) => <tr key={advisor.id}>
          <td><a className="admin-advisor-name" href={`/it-admin/advisors/${advisor.id}`}><UserAvatar userId={advisor.id} name={advisor.name} hasPhoto={Boolean(advisor.avatarStorageKey)} className="avatar small-avatar" /><strong>{advisor.name}</strong></a></td>
          <td className="muted-cell" dir="ltr">{advisor.email}</td>
          <td>{advisor.studentCount}</td>
          <td className="muted-cell">{created(advisor.createdAt)}</td>
          <td className="action-cell"><a className="text-link" href={`/it-admin/advisors/${advisor.id}`}>{t("Edit")}<Icon name="chevronRight" size={14} /></a></td>
        </tr>)}</tbody>
      </table>
    </section> : <EmptyStateCard icon="students" title={t("No advisor accounts yet")} description={t("Add the first advisor so students can be assigned to them.")} />}
  </PortalLayout>;
}
