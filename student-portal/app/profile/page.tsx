import PortalLayout from "../components/portal-layout";
import ProfilePhotoForm from "./profile-photo-form";
import ProfileDetailsForm from "./profile-details-form";
import { getLocalUser } from "../../lib/local-repository";
import { initialsOf } from "../../lib/phase-display";
import { requireSession } from "../../lib/session";
import { getTranslator } from "../../lib/i18n/server";

export default async function ProfilePage() {
  const session = await requireSession();
  const t = await getTranslator();
  const user = await getLocalUser(session.userId);
  const role = session.role === "student" ? "student" : session.role === "it_admin" ? "it_admin" : "advisor";
  const name = user?.name ?? t("Portal user");
  const roleLabel = session.role === "student" ? t("Student") : session.role === "it_admin" ? t("IT administrator") : t("Advisor");
  const initials = initialsOf(name);

  return <PortalLayout role={role} name={name} initials={initials} active="Profile">
    <div className="portal-heading"><h1>{t("Your profile")}</h1></div>
    <div className="profile-layout">
      <section className="portal-card profile-identity">
        <ProfilePhotoForm initials={initials} name={name} hasPhoto={Boolean(user?.avatarStorageKey)} />
        <div><h2>{name}</h2><span className="chip chip-blue">{roleLabel}</span></div>
      </section>
      <ProfileDetailsForm profile={{ name, email: user?.email ?? t("Not available"), dateOfBirth: user?.dateOfBirth, city: user?.city, phone: user?.phone }} />
      {session.role === "student" && <section className="portal-card danger-zone profile-danger-zone">
        <h2>{t("Delete account")}</h2>
        <p>{t("Permanently delete your student account and all data linked to it.")}</p>
        <a className="danger-button" href="/delete-account">{t("Delete my account")}</a>
      </section>}
    </div>
  </PortalLayout>;
}
