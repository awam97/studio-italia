import { notFound } from "next/navigation";
import PortalLayout from "../../../components/portal-layout";
import UniversityProfileView from "../../../components/university-profile";
import { getLocalUser } from "../../../../lib/local-repository";
import { getTranslator } from "../../../../lib/i18n/server";
import { requireSession } from "../../../../lib/session";
import { getUniversityProfile } from "../../../../lib/university-profiles";

export default async function StudentUniversityPage({ params, searchParams }: { params: Promise<{ university: string }>; searchParams: Promise<{ programme?: string | string[] }> }) {
  const session = await requireSession("student");
  const [{ university }, user, query] = await Promise.all([params, getLocalUser(session.userId), searchParams]);
  const profile = getUniversityProfile(university);
  if (!profile) notFound();
  const name = user?.name ?? (await getTranslator())("Student");
  return <PortalLayout role="student" name={name} initials={name.slice(0, 2).toUpperCase()} active="Study destinations"><UniversityProfileView profile={profile} backHref="/student/destinations" applyHref={`/student/applications/new?university=${encodeURIComponent(profile.university.name)}`} applyBase="/student/applications/new" initialProgrammeId={typeof query.programme === "string" ? query.programme : undefined} /></PortalLayout>;
}
