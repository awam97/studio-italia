import PortalLayout from "../../components/portal-layout";
import PhaseEditor from "./phase-editor";
import { getAdvisorWorkspace, getLocalUser, getStandardPhaseCatalog } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function AdvisorPhasesPage() {
  const session = await requireSession("advisor_admin");
  const [phases, workspace, user] = await Promise.all([getStandardPhaseCatalog(), getAdvisorWorkspace(session.userId), getLocalUser(session.userId)]);
  const name = user?.name ?? "Advisor";
  const activeStudents = new Set(workspace.students.map((item) => item.student.email)).size;
  return <PortalLayout role="advisor" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Phases" counts={{ Students: activeStudents }}><div className="portal-heading"><div><span className="portal-date">SERVICE CONFIGURATION</span><h1>Phases and pricing</h1><p>Set one price for each standard phase. Confirmed payments keep their recorded amount.</p></div></div><PhaseEditor phases={phases} /></PortalLayout>;
}
