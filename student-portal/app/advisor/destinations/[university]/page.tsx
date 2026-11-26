import { notFound } from "next/navigation";
import PortalLayout from "../../../components/portal-layout";
import UniversityProfileView from "../../../components/university-profile";
import { getLocalUser } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import { getUniversityProfile } from "../../../../lib/university-profiles";

export default async function AdvisorUniversityPage({ params }: { params: Promise<{ university: string }> }) {
  const session = await requireSession("advisor_admin");
  const [{ university }, user] = await Promise.all([params, getLocalUser(session.userId)]);
  const profile = getUniversityProfile(university);
  if (!profile) notFound();
  const name = user?.name ?? "Advisor";
  return <PortalLayout role="advisor" name={name} initials={name.slice(0, 2).toUpperCase()} active="Study destinations"><div className="portal-heading"><div><span className="portal-date">UNIVERSITY PROFILE</span><h1>{profile.university.name}</h1><p>Use official MUR data on programmes, fees, scholarships and housing to guide your student.</p></div></div><UniversityProfileView profile={profile} backHref="/advisor/destinations" /></PortalLayout>;
}
