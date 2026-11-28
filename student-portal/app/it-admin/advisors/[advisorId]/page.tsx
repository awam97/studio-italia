import PortalLayout from "../../../components/portal-layout";
import EmptyStateCard from "../../../components/empty-state-card";
import Icon from "../../../components/portal-icon";
import { getItAdminAdvisors, getLocalUser } from "../../../../lib/local-repository";
import { initialsOf } from "../../../../lib/phase-display";
import { requireSession } from "../../../../lib/session";
import { getTranslator } from "../../../../lib/i18n/server";
import AdvisorProfileForm from "./advisor-profile-form";
import AdvisorDeleteButton from "../advisor-delete-button";

export default async function AdvisorProfilePage({ params }: { params: Promise<{ advisorId: string }> }) {
  const session = await requireSession("it_admin");
  const t = await getTranslator();
  const { advisorId } = await params;
  const [admin, advisor, advisors] = await Promise.all([getLocalUser(session.userId), getLocalUser(advisorId), getItAdminAdvisors()]);
  const name = admin?.name ?? t("IT Administrator");
  const summary = advisors.find((item) => item.id === advisorId);
  const since = summary?.createdAt ? t.date(summary.createdAt, { month: "long", year: "numeric", timeZone: "Europe/Rome" }) : "";
  const created = summary?.createdAt ? t.date(summary.createdAt, { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Rome" }) : "—";
  return <PortalLayout role="it_admin" name={name} initials={initialsOf(name)} active="Advisors">
    <a className="back-link" href="/it-admin/advisors"><Icon name="chevronLeft" size={16} />{t("Advisors")}</a>
    {advisor && summary ? <>
      <div className="portal-heading"><h1 className="keep-title">{advisor.name}</h1></div>
      <div className="admin-detail-layout">
        <AdvisorProfileForm advisorId={advisorId} initial={{ name: advisor.name, email: advisor.email, city: advisor.city ?? "", phone: advisor.phone ?? "" }} />
        <div className="admin-detail-side">
          <section className="portal-card side-card"><h2>{t("Account")}</h2><dl className="detail-list">
            <div><dt>{t("Role")}</dt><dd>{t("Advisor")}</dd></div>
            <div><dt>{t("Students")}</dt><dd>{summary.studentCount}</dd></div>
            <div><dt>{t("Active applications")}</dt><dd>{summary.activeApplicationCount}</dd></div>
            <div><dt>{t("Created")}</dt><dd>{created}</dd></div>
          </dl></section>
          <section className="portal-card side-card danger-zone"><h2>{t("Danger zone")}</h2><p>{t("Deleting removes this advisor account. You will be asked to confirm. Advisors with assigned students cannot be deleted.")}</p><AdvisorDeleteButton advisorId={advisorId} advisorName={advisor.name} /></section>
        </div>
      </div>
    </> : <EmptyStateCard icon="students" title={t("Advisor not found")} description={t("This advisor account may have been deleted.")} actionHref="/it-admin/advisors" actionLabel={t("Back to advisors")} />}
  </PortalLayout>;
}
