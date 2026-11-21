import PortalLayout from "../../components/portal-layout";
import { getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import AdvisorForm from "./advisor-form";

export default async function ItAdminAdvisorsPage() {
  const session = await requireSession("it_admin");
  const user = await getLocalUser(session.userId);
  return <PortalLayout role="it_admin" name={user?.name ?? "IT Administrator"} initials="IT" active="Advisors"><div className="portal-heading"><div><span className="portal-date">ACCOUNT MANAGEMENT</span><h1>Advisor accounts</h1><p>Create advisor accounts and give them the default phase template.</p></div></div><AdvisorForm /><section className="portal-card"><span className="phase-eyebrow">ADVISOR DIRECTORY</span><h2>Advisor management</h2><p className="empty-state">Advisor accounts can now be provisioned from this workspace.</p></section></PortalLayout>;
}
