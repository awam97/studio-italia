import PortalLayout from "../../components/portal-layout";
import { getLocalUser } from "../../../lib/local-repository";
import { initialsOf } from "../../../lib/phase-display";
import { requireSession } from "../../../lib/session";
import { getSmtpSettings, toPublicSmtpSettings } from "../../../lib/portal-settings";
import SmtpSettingsForm from "./smtp-settings-form";

export const dynamic = "force-dynamic";

export default async function ItAdminSettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const session = await requireSession("it_admin");
  const { tab: requestedTab } = await searchParams;
  const tab = requestedTab === "email" ? "email" : "general";
  const [user, smtp] = await Promise.all([getLocalUser(session.userId), getSmtpSettings()]);
  const name = user?.name ?? "IT Administrator";
  const publicSmtp = toPublicSmtpSettings(smtp);
  return <PortalLayout role="it_admin" name={name} initials={initialsOf(name)} active="Settings">
    <div className="portal-heading"><div><h1>Settings</h1><p>Settings that apply across the student and advisor portal.</p></div></div>
    <div className="settings-layout">
      <nav className="settings-nav" aria-label="Settings sections">
        <a className={tab === "general" ? "active" : ""} aria-current={tab === "general" ? "page" : undefined} href="/it-admin/settings">General</a>
        <a className={tab === "email" ? "active" : ""} aria-current={tab === "email" ? "page" : undefined} href="/it-admin/settings?tab=email">Outgoing email{publicSmtp.configured ? null : <i className="messages-unread-dot" aria-label="Not configured" />}</a>
      </nav>
      <div className="settings-content">
        {tab === "general" ? <section className="portal-card">
          <h2>General</h2>
          <p className="muted-line">These values come from the deployment configuration and can&apos;t be changed here yet.</p>
          <div className="form-grid">
            <label>Portal name<input type="text" value="Studio in Italia" readOnly disabled /></label>
            <label>Support email<input type="email" value="support@studio-italia.local" readOnly disabled /></label>
            <label>Timezone<input type="text" value="Europe/Rome" readOnly disabled /></label>
          </div>
          <label className="switch-row"><input type="checkbox" role="switch" checked readOnly disabled /><span className="switch" aria-hidden="true" />New registrations: let students create their own account</label>
        </section> : <SmtpSettingsForm initial={publicSmtp} adminEmail={user?.email?.endsWith(".local") ? "" : user?.email ?? ""} />}
      </div>
    </div>
  </PortalLayout>;
}
