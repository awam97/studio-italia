import PortalLayout from "../components/portal-layout";
import ProfilePhotoForm from "./profile-photo-form";
import ProfileDetailsForm from "./profile-details-form";
import { getLocalUser } from "../../lib/local-repository";
import { initialsOf } from "../../lib/phase-display";
import { requireSession } from "../../lib/session";

export default async function ProfilePage() {
  const session = await requireSession();
  const user = await getLocalUser(session.userId);
  const role = session.role === "student" ? "student" : session.role === "it_admin" ? "it_admin" : "advisor";
  const name = user?.name ?? "Portal user";
  const roleLabel = session.role === "student" ? "Student" : session.role === "it_admin" ? "IT administrator" : "Advisor";
  const initials = initialsOf(name);

  return <PortalLayout role={role} name={name} initials={initials} active="Profile">
    <div className="portal-heading"><h1>Your profile</h1></div>
    <div className="profile-layout">
      <section className="portal-card profile-identity">
        <ProfilePhotoForm initials={initials} name={name} hasPhoto={Boolean(user?.avatarStorageKey)} />
        <div><h2>{name}</h2><span className="chip chip-blue">{roleLabel}</span></div>
      </section>
      <ProfileDetailsForm profile={{ name, email: user?.email ?? "Not available", dateOfBirth: user?.dateOfBirth, city: user?.city, phone: user?.phone }} />
    </div>
  </PortalLayout>;
}
