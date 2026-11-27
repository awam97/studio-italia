import PortalLayout from "../../components/portal-layout";
import DestinationsPage, { type DestinationsSearchParams } from "../../components/destinations-page";
import { getLocalUser } from "../../../lib/local-repository";
import { getTranslator } from "../../../lib/i18n/server";
import { requireSession } from "../../../lib/session";

export default async function StudentDestinationsPage({ searchParams }: { searchParams: Promise<DestinationsSearchParams> }) {
  const session = await requireSession("student");
  const [user, query] = await Promise.all([getLocalUser(session.userId), searchParams]);
  const name = user?.name ?? (await getTranslator())("Student");
  return <PortalLayout role="student" name={name} initials={name.slice(0, 2).toUpperCase()} active="Study destinations"><DestinationsPage searchParams={query} /></PortalLayout>;
}
