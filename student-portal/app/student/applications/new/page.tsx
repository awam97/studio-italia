import PortalLayout from "../../../components/portal-layout";
import { getLocalUser, getStudentOverview } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import ApplicationForm from "./application-form";

export default async function NewApplicationPage() {
  const session = await requireSession("student");
  const [user, overview] = await Promise.all([getLocalUser(session.userId), getStudentOverview(session.userId)]);
  const name = user?.name ?? "Student";
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Applications" applications={overview?.applications} applicationId={overview?.application?.id}><div className="portal-heading"><div><span className="portal-date">NEW STUDY PLAN</span><h1>Start an application</h1><p>Choose your destination and study programme. Your advisor will be notified after submission.</p></div><a className="secondary-button" href="/student/applications">All applications</a></div><ApplicationForm /></PortalLayout>;
}
