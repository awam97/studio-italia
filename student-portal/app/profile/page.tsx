import PortalLayout from "../components/portal-layout";
import ProfilePhotoForm from "./profile-photo-form";
import ProfileDetailsForm from "./profile-details-form";
import { getLocalUser } from "../../lib/local-repository";
import { requireSession } from "../../lib/session";

export default async function ProfilePage() {
  const session = await requireSession();
  const user = await getLocalUser(session.userId);
  const role = session.role === "student" ? "student" : session.role === "it_admin" ? "it_admin" : "advisor";
  const name = user?.name ?? "Portal user";
  const roleLabel = session.role === "student" ? "Student" : session.role === "it_admin" ? "IT Administrator" : "Advisor / Consultant — Admin";
  const initials = name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  return <PortalLayout role={role} name={name} initials={initials} active="Profile"><div className="portal-heading"><div><span className="portal-date">ACCOUNT SETTINGS</span><h1>Profile</h1><p>Review the account details used for your Studio Italia portal access.</p></div></div><section className="profile-grid"><article className="portal-card profile-card"><div className="profile-card-heading"><ProfilePhotoForm initials={initials} name={name} hasPhoto={Boolean(user?.avatarStorageKey)} /><div><h2>{name}</h2><p>{roleLabel}</p></div></div><ProfileDetailsForm profile={{ name, email: user?.email ?? "Not available", dateOfBirth: user?.dateOfBirth, city: user?.city, phone: user?.phone }} /><dl className="profile-details"><div><dt>Role</dt><dd>{roleLabel}</dd></div></dl></article></section></PortalLayout>;
}
