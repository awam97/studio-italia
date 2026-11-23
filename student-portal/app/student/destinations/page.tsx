import PortalLayout from "../../components/portal-layout";
import StudyDestinations from "../../components/interactive-study-destinations";
import { getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function StudentDestinationsPage() { const session = await requireSession("student"); const user = await getLocalUser(session.userId); const name = user?.name ?? "Student"; return <PortalLayout role="student" name={name} initials={name.slice(0, 2).toUpperCase()} active="Study destinations"><div className="portal-heading"><div><span className="portal-date">UNIVERSITIES & SCHOLARSHIPS</span><h1>Study destinations</h1><p>Compare Italian university regions and discover their scholarship authorities.</p></div></div><StudyDestinations /></PortalLayout>; }
