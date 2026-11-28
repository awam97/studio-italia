import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import { getLocalUser } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";

export default async function ItAdminSupportPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const session = await requireSession("it_admin");
  const t = await getTranslator();
  const { tab: requestedTab } = await searchParams;
  const tab = requestedTab === "closed" ? "closed" : "open";
  const user = await getLocalUser(session.userId);
  const name = user?.name ?? t("IT Administrator");
  return <PortalLayout role="it_admin" name={name} initials={initialsOf(name)} active="Support requests">
    <div className="portal-heading"><h1>{t("Support requests")}</h1></div>
    <nav className="portal-tabs" aria-label={t("Request status")}>
      <a className={tab === "open" ? "active" : ""} aria-current={tab === "open" ? "page" : undefined} href="/it-admin/support">{t("Open")}<span className="count">0</span></a>
      <a className={tab === "closed" ? "active" : ""} aria-current={tab === "closed" ? "page" : undefined} href="/it-admin/support?tab=closed">{t("Closed")}<span className="count">0</span></a>
    </nav>
    <EmptyStateCard icon="support" title={tab === "open" ? t("No open support requests") : t("No closed support requests")} description={t("Technical support requests from students and advisors will appear here.")} />
  </PortalLayout>;
}
