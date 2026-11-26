import PortalLayout from "../../../components/portal-layout";
import EmptyStateCard from "../../../components/empty-state-card";
import Icon from "../../../components/portal-icon";
import { getItAdminAdvisors, getLocalUser } from "../../../../lib/local-repository";
import { initialsOf } from "../../../../lib/phase-display";
import { requireSession } from "../../../../lib/session";
import AdvisorProfileForm from "./advisor-profile-form";
import AdvisorDeleteButton from "../advisor-delete-button";

export default async function AdvisorProfilePage({ params }: { params: Promise<{ advisorId: string }> }) {
  const session = await requireSession("it_admin");
  const { advisorId } = await params;
  const [admin, advisor, advisors] = await Promise.all([getLocalUser(session.userId), getLocalUser(advisorId), getItAdminAdvisors()]);
  const name = admin?.name ?? "IT Administrator";
  const summary = advisors.find((item) => item.id === advisorId);
  const since = summary?.createdAt ? new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "Europe/Rome" }).format(new Date(summary.createdAt)) : "";
  const created = summary?.createdAt ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Rome" }).format(new Date(summary.createdAt)) : "—";
  return <PortalLayout role="it_admin" name={name} initials={initialsOf(name)} active="Advisors">
    <a className="back-link" href="/it-admin/advisors"><Icon name="chevronLeft" size={16} />Advisors</a>
    {advisor && summary ? <>
      <div className="portal-heading"><div><h1>{advisor.name}</h1><p>{since ? `Advisor since ${since}.` : "Advisor account."}</p></div></div>
      <div className="admin-detail-layout">
        <AdvisorProfileForm advisorId={advisorId} initial={{ name: advisor.name, email: advisor.email, city: advisor.city ?? "", phone: advisor.phone ?? "" }} />
        <div className="admin-detail-side">
          <section className="portal-card side-card"><h2>Account</h2><dl className="detail-list">
            <div><dt>Role</dt><dd>Advisor</dd></div>
            <div><dt>Students</dt><dd>{summary.studentCount}</dd></div>
            <div><dt>Active applications</dt><dd>{summary.activeApplicationCount}</dd></div>
            <div><dt>Created</dt><dd>{created}</dd></div>
          </dl></section>
          <section className="portal-card side-card danger-zone"><h2>Danger zone</h2><p>Deleting removes this advisor account. You will be asked to confirm. Advisors with assigned students cannot be deleted.</p><AdvisorDeleteButton advisorId={advisorId} advisorName={advisor.name} /></section>
        </div>
      </div>
    </> : <EmptyStateCard icon="students" title="Advisor not found" description="This advisor account may have been deleted." actionHref="/it-admin/advisors" actionLabel="Back to advisors" />}
  </PortalLayout>;
}
