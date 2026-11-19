import PortalLayout from "../components/portal-layout";
import { getLocalUser } from "../../lib/local-repository";
import { requireSession } from "../../lib/session";

export default async function ProfilePage() {
  const session = await requireSession();
  const user = await getLocalUser(session.userId);
  const role = session.role === "student" ? "student" : "advisor";
  const name = user?.name ?? "Portal user";
  const roleLabel = session.role === "student" ? "Student" : "Advisor / Consultant — Admin";
  const initials = name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  return <PortalLayout role={role} name={name} initials={initials} active="Profile"><div className="portal-heading"><div><span className="portal-date">ACCOUNT SETTINGS</span><h1>Profile</h1><p>Review the account details used for your Studio Italia portal access.</p></div></div><section className="profile-grid"><article className="portal-card profile-card"><div className="profile-card-heading"><span className="avatar profile-avatar">{initials}</span><div><h2>{name}</h2><p>{roleLabel}</p></div></div><dl className="profile-details"><div><dt>Email</dt><dd>{user?.email ?? "Not available"}</dd></div><div><dt>Role</dt><dd>{roleLabel}</dd></div></dl></article><article className="portal-card profile-note"><span className="phase-eyebrow">ACCOUNT SUPPORT</span><h2>Need to change something?</h2><p>Contact the Studio Italia team if your name, email, or role needs to be updated.</p><a className="secondary-button" href="mailto:support@studio-italia.local">Contact support</a></article></section></PortalLayout>;
}
