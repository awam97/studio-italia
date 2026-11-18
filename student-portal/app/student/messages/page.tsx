import PortalLayout from "../../components/portal-layout";
import MessageThread from "../../components/message-thread";
import { getLocalUser, getStudentMessages, getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function MessagesPage() {
  const session = await requireSession("student");
  const [user, messages, overview] = await Promise.all([getLocalUser(session.userId), getStudentMessages(session.userId), getStudentOverview(session.userId)]);
  const name = user?.name ?? "Student";
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Messages"><div className="portal-heading"><div><span className="portal-date">ADVISOR SUPPORT</span><h1>Messages</h1><p>Contact your Studio Italia advisor about your application.</p></div><span className="status-pill">{overview?.advisor?.name ?? "Advisor assigned"}</span></div><section className="portal-card"><h2>Message your advisor</h2><p className="message-intro">Keep your application questions and answers in one secure place.</p><MessageThread initialMessages={messages} currentUserId={session.userId} applicationId={overview?.application?.id} /></section></PortalLayout>;
}
