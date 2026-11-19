import PortalLayout from "../../../components/portal-layout";
import ApplicationForm from "../application-form";
import { getLocalUser, getStudentOverview } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";

export default async function NewApplicationPage() {
  const session = await requireSession("student");
  const [overview, profile] = await Promise.all([getStudentOverview(session.userId), getLocalUser(session.userId)]);
  const name = overview?.student?.name ?? profile?.name ?? "Student";
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Overview" applications={overview?.applications} applicationId={overview?.application?.id}>
    <div className="portal-heading"><div><span className="portal-date">NEW APPLICATION</span><h1>Start a study application</h1><p>Tell us where and what you want to study. Your advisor will review it and set up the first phase.</p></div></div>
    <article className="portal-card application-details-card"><div className="card-heading"><div><span className="phase-eyebrow">STUDY DESTINATION</span><h2>Application details</h2></div></div><ApplicationForm /></article>
  </PortalLayout>;
}
