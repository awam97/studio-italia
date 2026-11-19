import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import MessageThread from "../../components/message-thread";
import UserAvatar from "../../components/user-avatar";
import { getLocalUser, getStudentMessages, getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [user, messages, overview] = await Promise.all([getLocalUser(session.userId), getStudentMessages(session.userId, applicationId), getStudentOverview(session.userId, applicationId)]);
  const name = user?.name ?? "Student";
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Messages" applications={overview?.applications} applicationId={overview?.application?.id}><div className="portal-heading"><div><span className="portal-date">ADVISOR SUPPORT</span><h1>{overview?.advisor ? `Chat with ${overview.advisor.name}` : "Messages"}</h1><p>One conversation with your Studio Italia advisor, covering all your applications.</p></div><span className="status-pill">{overview?.advisor?.name ?? "Advisor assigned"}</span></div>{overview?.application && overview.advisor ? <section className="portal-card"><div className="student-message-heading"><UserAvatar userId={overview.advisor.id} name={overview.advisor.name} hasPhoto={Boolean(overview.advisor.avatarStorageKey)} className="small-avatar" /><div><h2>Message your advisor</h2><p className="message-intro">Keep all your questions and answers in one secure place.</p></div></div><MessageThread initialMessages={messages} currentUserId={session.userId} participants={[{ id: session.userId, name, hasPhoto: Boolean(user?.avatarStorageKey) }, { id: overview.advisor.id, name: overview.advisor.name, hasPhoto: Boolean(overview.advisor.avatarStorageKey) }]} applicationId={overview.application.id} /></section> : <EmptyStateCard eyebrow="ADVISOR SUPPORT" title="Your advisor has not been assigned yet" description="Messaging will become available after your application is created and assigned to an advisor." />}</PortalLayout>;
}
