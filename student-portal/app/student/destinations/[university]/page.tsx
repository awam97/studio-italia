import { notFound } from "next/navigation";
import PortalLayout from "../../../components/portal-layout";
import UniversityProfileView from "../../../components/university-profile";
import { getLocalUser } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import { getUniversityProfile } from "../../../../lib/university-profiles";

export default async function StudentUniversityPage({ params }: { params: Promise<{ university: string }> }) {
  const session = await requireSession("student");
  const [{ university }, user] = await Promise.all([params, getLocalUser(session.userId)]);
  const profile = getUniversityProfile(university);
  if (!profile) notFound();
  const name = user?.name ?? "Student";
  return <PortalLayout role="student" name={name} initials={name.slice(0, 2).toUpperCase()} active="Study destinations"><div className="portal-heading"><div><span className="portal-date">UNIVERSITY PROFILE</span><h1>{profile.university.name}</h1><p>Programmes, fees, scholarships and housing from official MUR data.</p></div></div><UniversityProfileView profile={profile} backHref="/student/destinations" /></PortalLayout>;
}
