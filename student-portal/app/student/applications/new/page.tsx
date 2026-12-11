import PortalLayout from "../../../components/portal-layout";
import Icon from "../../../components/portal-icon";
import ApplicationForm from "../application-form";
import { getLocalUser, getStudentOverview } from "../../../../lib/local-repository";
import { initialsOf } from "../../../../lib/phase-display";
import { requireSession } from "../../../../lib/session";
import { getTranslator } from "../../../../lib/i18n/server";

export default async function NewApplicationPage() {
  const session = await requireSession("student");
  const t = await getTranslator();
  const [overview, profile] = await Promise.all([getStudentOverview(session.userId), getLocalUser(session.userId)]);
  const name = overview?.student?.name ?? profile?.name ?? t("Student");
  const advisorFirstName = overview?.advisor?.name?.split(" ")[0];
  return <PortalLayout role="student" name={name} initials={initialsOf(name)} active="Applications" applications={overview?.applications} applicationId={overview?.application?.id}>
    <a className="back-link" href="/student/applications"><Icon name="chevronLeft" size={16} />{t("Applications")}</a>
    <div className="portal-heading"><h1 className="keep-title">{t("Start a study application")}</h1></div>
    <div className="form-with-aside">
      <article className="portal-card application-details-card"><ApplicationForm profile={{ name, email: profile?.email ?? "", dateOfBirth: profile?.dateOfBirth, city: profile?.city, phone: profile?.phone }} /></article>
      <aside className="portal-card what-next-card">
        <h2>{t("What happens next")}</h2>
        <ol className="numbered-steps">
          <li><span>1</span><div><strong>{t("Your advisor is notified")}</strong><small>{advisorFirstName ? t("{name} gets an email and reviews your choice.", { name: advisorFirstName }) : t("Your advisor gets an email and reviews your choice.")}</small></div></li>
          <li><span>2</span><div><strong>Advisor review</strong><small>They assess your previous studies and language certifications.</small></div></li>
          <li><span>3</span><div><strong>{t("Documents are requested")}</strong><small>{t("They appear in your Documents checklist.")}</small></div></li>
        </ol>
      </aside>
    </div>
  </PortalLayout>;
}
