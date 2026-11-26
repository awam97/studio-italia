import PortalLayout from "../../components/portal-layout";
import StudyDestinations from "../../components/interactive-study-destinations";
import { getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import { getProgrammeSummaries } from "../../../lib/university-profiles";

export default async function AdvisorDestinationsPage() { const session = await requireSession("advisor_admin"); const user = await getLocalUser(session.userId); const name = user?.name ?? "Advisor"; return <PortalLayout role="advisor" name={name} initials={name.slice(0, 2).toUpperCase()} active="Study destinations"><div className="portal-heading"><div><span className="portal-date">COUNSELING TOOL</span><h1>Study destinations</h1><p>Compare regions and universities, with programmes, fees, scholarships and housing for each, to guide students.</p></div></div><StudyDestinations advisor summaries={getProgrammeSummaries()} /></PortalLayout>; }
