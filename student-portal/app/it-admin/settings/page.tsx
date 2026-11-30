import InfoTip from "../../components/info-tip";
import PortalLayout from "../../components/portal-layout";
import { getLocalUser } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";
import { getSmtpSettings, toPublicSmtpSettings } from "../../../lib/portal-settings";
import SmtpSettingsForm from "./smtp-settings-form";
import OfficialSourcesPanel, { type SourceRow } from "./official-sources-panel";
import { getOfficialSourceStatus } from "../../../lib/official-calls";

export const dynamic = "force-dynamic";

export default async function ItAdminSettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const session = await requireSession("it_admin");
  const t = await getTranslator();
  const { tab: requestedTab } = await searchParams;
  const tab = requestedTab === "email" ? "email" : requestedTab === "sources" ? "sources" : "general";
  const [user, smtp] = await Promise.all([getLocalUser(session.userId), getSmtpSettings()]);
  const name = user?.name ?? t("IT Administrator");
  const sources: SourceRow[] = tab === "sources" ? (await getOfficialSourceStatus().catch(() => [])).map((item) => ({ id: item.source.id, label: item.source.label, scope: item.source.university ?? item.source.region ?? "Italy", url: item.source.url, status: item.status, error: item.error, checkedAt: item.checkedAt?.toISOString(), changedAt: item.changedAt?.toISOString(), calls: item.calls, academicYear: item.academicYear })) : [];
  const publicSmtp = toPublicSmtpSettings(smtp);
  return <PortalLayout role="it_admin" name={name} initials={initialsOf(name)} active="Settings">
    <div className="portal-heading"><h1>{t("Settings")}</h1></div>
    <div className="settings-layout is-tabbed">
      <nav className="portal-tabs" aria-label={t("Settings sections")}>
        <a className={tab === "general" ? "active" : ""} aria-current={tab === "general" ? "page" : undefined} href="/it-admin/settings">{t("General")}</a>
        <a className={tab === "email" ? "active" : ""} aria-current={tab === "email" ? "page" : undefined} href="/it-admin/settings?tab=email">{t("Outgoing email")}{publicSmtp.configured ? null : <i className="messages-unread-dot" aria-label={t("Not configured")} />}</a>
        <a className={tab === "sources" ? "active" : ""} aria-current={tab === "sources" ? "page" : undefined} href="/it-admin/settings?tab=sources">{t("Official data")}</a>
      </nav>
      <div className="settings-content">
        {tab === "general" ? <section className="portal-card">
          <h2 className="heading-with-tip quiet-title">{t("General")}<InfoTip label={t("Why these are read only")}><p>{t("These values come from the deployment configuration and can't be changed here yet.")}</p></InfoTip></h2>
          <div className="form-grid">
            <label>{t("Portal name")}<input type="text" value="Studio in Italia" readOnly disabled /></label>
            <label>{t("Support email")}<input type="email" value="support@studio-italia.local" readOnly disabled /></label>
            <label>{t("Timezone")}<input type="text" value="Europe/Rome" readOnly disabled /></label>
          </div>
          <label className="switch-row"><input type="checkbox" role="switch" checked readOnly disabled /><span className="switch" aria-hidden="true" />{t("New registrations: let students create their own account")}</label>
        </section> : tab === "sources" ? <OfficialSourcesPanel initial={sources} /> : <SmtpSettingsForm initial={publicSmtp} adminEmail={user?.email?.endsWith(".local") ? "" : user?.email ?? ""} />}
      </div>
    </div>
  </PortalLayout>;
}
