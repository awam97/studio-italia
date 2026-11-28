import PortalLayout from "../../components/portal-layout";
import PhaseTemplateEditor from "./phase-template-editor";
import { getAdvisorPhaseTemplates, getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";

export default async function AdvisorPhasesPage() {
  const session = await requireSession("advisor_admin");
  const t = await getTranslator();
  const [workspace, user, phases] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId), getAdvisorPhaseTemplates(session.userId)]);
  const name = user?.name ?? t("Advisor");
  const activeStudents = new Set(workspace.students.map((item) => item.student.id)).size;
  const activeCounts: Record<number, number> = {};
  for (const item of workspace.students) {
    const current = item.phases.find((phase) => phase.status === "CURRENT");
    if (current) activeCounts[current.order] = (activeCounts[current.order] ?? 0) + 1;
  }
  return <PortalLayout role="advisor" name={name} initials={initialsOf(name)} active="Phases" counts={{ Students: activeStudents, Documents: workspace.pendingDocuments.length }}>
    <div className="portal-heading"><h1>{t("Phases and pricing")}</h1></div>
    <div className="phase-management-layout"><PhaseTemplateEditor initial={phases} activeCounts={activeCounts} /></div>
  </PortalLayout>;
}
