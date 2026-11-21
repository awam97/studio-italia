import PortalLayout from "../../components/portal-layout";
import PhaseTemplateEditor from "./phase-template-editor";
import { getAdvisorPhaseTemplates, getAdvisorWorkspace, getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function AdvisorPhasesPage() {
  const session = await requireSession("advisor_admin");
  const [workspace, user, phases] = await Promise.all([getAdvisorWorkspace(session.userId), getLocalUser(session.userId), getAdvisorPhaseTemplates(session.userId)]);
  const name = user?.name ?? "Advisor";
  const activeStudents = new Set(workspace.students.map((item) => item.student.email)).size;
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Phases" counts={{ Students: activeStudents }}><div className="portal-heading"><div><span className="portal-date">APPLICATION CONFIGURATION</span><h1>Phases and pricing</h1><p>Customize the default phases used for your new applications.</p></div></div><div className="phase-management-layout single"><PhaseTemplateEditor initial={phases} /></div></PortalLayout>;
}
