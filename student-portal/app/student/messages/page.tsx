import PortalLayout from "../../components/portal-layout";
import EmptyStateCard from "../../components/empty-state-card";
import MessageThread from "../../components/message-thread";
import UserAvatar from "../../components/user-avatar";
import Icon from "../../components/portal-icon";
import { getLocalUser, getStudentMessages, getStudentOverview } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import { getTranslator } from "../../../lib/i18n/server";

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const session = await requireSession("student");
  const t = await getTranslator();
  const params = await searchParams;
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const [user, messages, overview] = await Promise.all([getLocalUser(session.userId), getStudentMessages(session.userId, applicationId), getStudentOverview(session.userId, applicationId)]);
  const name = user?.name ?? t("Student");
  const advisor = overview?.advisor;
  return <PortalLayout role="student" name={name} initials={name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} active="Messages" applications={overview?.applications} applicationId={overview?.application?.id}>
    {overview?.application && advisor ? <div className="messages-workspace student-messages">
      <section className="portal-card messages-chat-panel">
        <div className="messages-chat-heading student-message-heading"><div className="messages-chat-person"><UserAvatar userId={advisor.id} name={advisor.name} hasPhoto={Boolean(advisor.avatarStorageKey)} className="small-avatar" /><div><h2>{advisor.name}</h2><p>{t("Your advisor · one conversation for all your applications")}</p></div></div><a className="icon-button" href={`/student/appointments?applicationId=${encodeURIComponent(overview.application.id)}`} aria-label={t("Book a call")}><Icon name="appointments" /></a></div>
        <MessageThread initialMessages={messages} currentUserId={session.userId} participants={[{ id: session.userId, name, hasPhoto: Boolean(user?.avatarStorageKey) }, { id: advisor.id, name: advisor.name, hasPhoto: Boolean(advisor.avatarStorageKey) }]} applicationId={overview.application.id} placeholder={t("Write to {name}…", { name: advisor.name.split(" ")[0] })} />
      </section>
      <aside className="portal-card messages-context">
        <UserAvatar userId={advisor.id} name={advisor.name} hasPhoto={Boolean(advisor.avatarStorageKey)} className="support-avatar messages-context-avatar" />
        <h2>{advisor.name}</h2>
        <p className="muted-line small">{t("Your advisor · usually replies within 1 business day")}</p>
        <a className="primary-button" href={`/student/appointments?applicationId=${encodeURIComponent(overview.application.id)}`}><Icon name="appointments" size={16} />{t("Book a call")}</a>
      </aside>
    </div> : <EmptyStateCard icon="messages" title={t("Your advisor has not been assigned yet")} description={t("Messaging opens once your application is created and assigned to an advisor.")} />}
  </PortalLayout>;
}
