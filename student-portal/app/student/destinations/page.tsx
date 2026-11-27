import PortalLayout from "../../components/portal-layout";
import StudyDestinations from "../../components/interactive-study-destinations";
import { getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import { getProgrammeSummaries } from "../../../lib/university-profiles";

export default async function StudentDestinationsPage() { const session = await requireSession("student"); const user = await getLocalUser(session.userId); const name = user?.name ?? "Student"; return <PortalLayout role="student" name={name} initials={name.slice(0, 2).toUpperCase()} active="Study destinations"><div className="portal-heading"><h1>Study destinations</h1></div><StudyDestinations summaries={getProgrammeSummaries()} /></PortalLayout>; }
