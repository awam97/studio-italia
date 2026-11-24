import PortalLayout from "../../components/portal-layout";
import { getLocalUser } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import { getSmtpSettings, toPublicSmtpSettings } from "../../../lib/portal-settings";
import SmtpSettingsForm from "./smtp-settings-form";

export const dynamic = "force-dynamic";

export default async function ItAdminSettingsPage() {
  const session = await requireSession("it_admin");
  const [user, smtp] = await Promise.all([getLocalUser(session.userId), getSmtpSettings()]);
  return <PortalLayout role="it_admin" name={user?.name ?? "IT Administrator"} initials="IT" active="Settings">
    <div className="portal-heading"><div><span className="portal-date">PORTAL CONFIGURATION</span><h1>General settings</h1><p>Manage the settings that apply across the student and advisor portal.</p></div></div>
    <section className="portal-card admin-settings-card"><div className="card-heading"><div><span className="phase-eyebrow">BRAND & CONTACT</span><h2>Portal identity</h2></div><span className="status-pill">Saved</span></div><div className="admin-form-grid"><label>Portal name<input defaultValue="Studio Italia" /></label><label>Support email<input type="email" defaultValue="support@studio-italia.local" /></label><label>Timezone<select defaultValue="Europe/Rome"><option>Europe/Rome</option><option>UTC</option></select></label><label>New registrations<select defaultValue="enabled"><option value="enabled">Enabled</option><option value="disabled">Disabled</option></select></label></div><button className="primary-button" type="button">Save settings</button></section>
    <SmtpSettingsForm initial={toPublicSmtpSettings(smtp)} adminEmail={user?.email?.endsWith(".local") ? "" : user?.email ?? ""} />
  </PortalLayout>;
}
