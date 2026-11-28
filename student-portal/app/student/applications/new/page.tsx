import PortalLayout from "../../../components/portal-layout";
import Icon from "../../../components/portal-icon";
import ApplicationForm from "../application-form";
import { getLocalUser, getStandardPhasePrices, getStudentOverview } from "../../../../lib/local-repository";
import { formatEuro, initialsOf } from "../../../../lib/phase-display";
import { ITALIAN_UNIVERSITIES } from "../../../../lib/italian-universities";
import { requireSession } from "../../../../lib/session";
import { getTranslator } from "../../../../lib/i18n/server";
import { STUDY_TYPES } from "../../../../lib/study-catalog";
import { getProgrammeOptions } from "../../../../lib/university-profiles";

export default async function NewApplicationPage({ searchParams }: { searchParams: Promise<{ university?: string | string[]; studyType?: string | string[]; title?: string | string[]; programmeId?: string | string[] }> }) {
  const session = await requireSession("student");
  const t = await getTranslator();
  const query = await searchParams;
  const initialUniversity = typeof query.university === "string" && ITALIAN_UNIVERSITIES.some((item) => item.name === query.university) ? query.university : undefined;
  const initialStudyType = STUDY_TYPES.find((type) => type.value === query.studyType)?.value;
  const initialProgramme = initialUniversity && typeof query.programmeId === "string" ? getProgrammeOptions(initialUniversity).find((item) => item.id === query.programmeId) : undefined;
  const initialTitle = typeof query.title === "string" && query.title.trim().length >= 2 ? query.title.trim().slice(0, 120) : undefined;
  const [overview, profile, prices] = await Promise.all([getStudentOverview(session.userId), getLocalUser(session.userId), getStandardPhasePrices().catch(() => [])]);
  const name = overview?.student?.name ?? profile?.name ?? t("Student");
  const firstPhase = prices.find((phase) => phase.order === 1);
  const advisorFirstName = overview?.advisor?.name?.split(" ")[0];
  return <PortalLayout role="student" name={name} initials={initialsOf(name)} active="Applications" applications={overview?.applications} applicationId={overview?.application?.id}>
    <a className="back-link" href="/student/applications"><Icon name="chevronLeft" size={16} />{t("Applications")}</a>
    <div className="portal-heading"><h1 className="keep-title">{t("Start a study application")}</h1></div>
    <div className="form-with-aside">
      <article className="portal-card application-details-card"><ApplicationForm initialUniversity={initialUniversity} initialStudyType={initialStudyType} initialTitle={initialTitle} initialProgramme={initialProgramme?.label} /></article>
      <aside className="portal-card what-next-card">
        <h2>{t("What happens next")}</h2>
        <ol className="numbered-steps">
          <li><span>1</span><div><strong>{t("Your advisor is notified")}</strong><small>{advisorFirstName ? t("{name} gets an email and reviews your choice.", { name: advisorFirstName }) : t("Your advisor gets an email and reviews your choice.")}</small></div></li>
          <li><span>2</span><div><strong>{t("Phase 1 opens")}</strong><small>{firstPhase ? (firstPhase.priceCents > 0 ? t("{phase}, {price}.", { phase: t.dynamic(firstPhase.name), price: formatEuro(firstPhase.priceCents, t) }) : t("{phase}, price confirmed by your advisor.", { phase: t.dynamic(firstPhase.name) })) : t("Profile and eligibility.")}</small></div></li>
          <li><span>3</span><div><strong>{t("Documents are requested")}</strong><small>{t("They appear in your Documents checklist.")}</small></div></li>
        </ol>
        <a className="text-link" href="/student/destinations">{t("Not sure yet? Explore study destinations")}</a>
      </aside>
    </div>
  </PortalLayout>;
}
