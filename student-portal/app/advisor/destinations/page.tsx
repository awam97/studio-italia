import PortalLayout from "../../components/portal-layout";
import DestinationsPage, { type DestinationsSearchParams } from "../../components/destinations-page";
import { getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function AdvisorDestinationsPage({ searchParams }: { searchParams: Promise<DestinationsSearchParams> }) {
  const session = await requireSession("advisor_admin");
  const [user, query] = await Promise.all([getLocalUser(session.userId), searchParams]);
  const name = user?.name ?? "Advisor";
  return <PortalLayout role="advisor" name={name} initials={name.slice(0, 2).toUpperCase()} active="Study destinations"><DestinationsPage advisor searchParams={query} /></PortalLayout>;
}
