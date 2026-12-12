import PortalLayout from "../../../components/portal-layout";
import EmptyStateCard from "../../../components/empty-state-card";
import Icon from "../../../components/portal-icon";
import UserAvatar from "../../../components/user-avatar";
import { ModalButton } from "../../../components/compact-ui";
import DocumentReview from "../../document-review";
import RequestDocumentForm from "../../documents/request-document-form";
import ArchiveApplicationButton from "./archive-application";
import DeleteStudentButton from "./delete-student";
import EditStudentPhasesButton from "./edit-student-phases";
import { checkStaffStudentDeletion } from "../../../../lib/account-deletion";
import { archiveReasonLabel } from "../../../../lib/archive-reasons";
import { getLocalUser } from "../../../../lib/local-repository";
import { ageFrom, getAdvisorStudentProfile } from "../../../../lib/advisor-student-profile";
import { documentStatusChip, formatEuro, initialsOf, paymentStatusChip, phasePriceLine } from "../../../../lib/phase-display";
import { STUDY_TYPES } from "../../../../lib/study-catalog";
import { requireSession } from "../../../../lib/session";
import { getTranslator } from "../../../../lib/i18n/server";

const TABS = ["journey", "documents", "payments", "calls", "messages"] as const;
type Tab = (typeof TABS)[number];

export default async function AdvisorStudentProfilePage({ params, searchParams }: { params: Promise<{ studentId: string }>; searchParams: Promise<{ applicationId?: string | string[]; tab?: string | string[] }> }) {
  const session = await requireSession("advisor_admin");
  const t = await getTranslator();
  const { studentId } = await params;
  const query = await searchParams;
  const [user, profile] = await Promise.all([getLocalUser(session.userId), getAdvisorStudentProfile(session.userId, studentId)]);
  const name = user?.name ?? t("Advisor");
  const layout = (children: React.ReactNode) => <PortalLayout role="advisor" name={name} initials={initialsOf(name)} active="Students">
    <a className="back-link" href="/advisor/students"><Icon name="chevronLeft" size={16} />{t("Students")}</a>
    {children}
  </PortalLayout>;
  if (!profile) return layout(<EmptyStateCard icon="students" title={t("Student not found")} description={t("This student is not assigned to you, or the account was deleted.")} actionHref="/advisor/students" actionLabel={t("Back to students")} />);

  const { student, applications } = profile;
  const deletion = await checkStaffStudentDeletion(student.id, { userId: session.userId, role: "advisor_admin" });
  const requestedApplication = typeof query.applicationId === "string" ? query.applicationId : undefined;
  const selected = applications.find((item) => item.application.id === requestedApplication) ?? applications[0];
  const tab: Tab = TABS.find((item) => item === query.tab) ?? "journey";
  const href = (next: { tab?: Tab; applicationId?: string }) => {
    const search = new URLSearchParams();
    const applicationId = next.applicationId ?? selected?.application.id;
    if (applicationId && applications.length > 1) search.set("applicationId", applicationId);
    const nextTab = next.tab ?? tab;
    if (nextTab !== "journey") search.set("tab", nextTab);
    const text = search.toString();
    return `/advisor/students/${encodeURIComponent(student.id)}${text ? `?${text}` : ""}`;
  };
  const dateTime = (value: string) => t.date(value, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
  const day = (value: string) => t.date(value, { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Rome" });
  const age = ageFrom(student.dateOfBirth);
  const birthDate = student.dateOfBirth ? t.date(new Date(`${student.dateOfBirth.slice(0, 10)}T00:00:00.000Z`), { dateStyle: "medium", timeZone: "UTC" }) : undefined;

  const studyType = STUDY_TYPES.find((type) => type.value === selected?.application.studyType)?.label;
  const phases = selected?.phases ?? [];
  const documents = selected?.documents ?? [];
  const payments = selected?.payments ?? [];
  const current = phases.find((phase) => phase.status === "CURRENT");
  const toReview = documents.filter((document) => document.status === "PENDING_REVIEW");
  const calls = selected ? { upcoming: profile.upcomingCalls.filter((call) => call.applicationId === selected.application.id), past: profile.pastCalls.filter((call) => call.applicationId === selected.application.id) } : { upcoming: [], past: [] };
  const paidCents = payments.filter((payment) => payment.status === "PAID").reduce((sum, payment) => sum + payment.amountCents, 0);
  const recentMessages = profile.messages.slice(-6);
  const unread = profile.messages.filter((message) => message.recipientId === session.userId && !message.read).length;
  const tabs: Array<[Tab, string, number]> = [["journey", t("Journey"), 0], ["documents", t("Documents"), toReview.length], ["payments", t("Payments"), payments.filter((payment) => payment.status === "PROCESSING").length], ["calls", t("Calls"), calls.upcoming.length], ["messages", t("Messages"), unread]];
  const archivedAt = selected?.application.archivedAt;
  const archiveReason = archiveReasonLabel(selected?.application.archiveReason);
  const requestOptions = applications.filter((item) => !item.application.archivedAt).map((item) => ({ id: item.application.id, label: item.application.title }));

  return layout(<>
    <section className="portal-card student-profile-head">
      <UserAvatar userId={student.id} name={student.name} hasPhoto={student.hasPhoto} className="student-profile-avatar" />
      <div className="student-profile-title">
        <h1 className="keep-title">{student.name}</h1>
        <p>
          {archivedAt ? <span className="chip chip-grey">{archiveReason ? `${t("Archived")} · ${t.dynamic(archiveReason)}` : t("Archived")}</span> : current ? <span className="chip chip-orange">{t("Phase {order}", { order: current.order })} · {t.dynamic(current.name)}</span> : <span className="chip chip-grey">{t("No application yet")}</span>}
          {selected?.application.university ? <small>{selected.application.university}</small> : null}
        </p>
      </div>
      <div className="student-profile-actions">
        <a className="secondary-button" href={`/advisor/messages?studentId=${encodeURIComponent(student.id)}`}><Icon name="messages" size={16} />{t("Message")}</a>
        {selected ? <ArchiveApplicationButton applicationId={selected.application.id} applicationLabel={selected.application.university ?? selected.application.title} studentName={student.name} archived={Boolean(archivedAt)} /> : null}
        {requestOptions.length ? <ModalButton className="primary-button" icon="plus" label={t("Request document")} title={t("Request a document")}><RequestDocumentForm students={[{ id: student.id, name: student.name, applications: requestOptions }]} /></ModalButton> : null}
      </div>
    </section>

    <div className="admin-detail-layout student-profile-layout">
      <div className="student-profile-main">
        {applications.length > 1 ? <nav className="student-profile-apps" aria-label={t("Applications")}>
          {applications.map((item) => <a key={item.application.id} href={href({ applicationId: item.application.id })} className={item.application.id === selected?.application.id ? "active" : ""} aria-current={item.application.id === selected?.application.id ? "page" : undefined}>
            <strong>{item.application.university ?? item.application.title}</strong>
            <small>{item.application.archivedAt ? t("Archived") : t.number(item.application.progress / 100, { style: "percent" })}</small>
          </a>)}
        </nav> : null}

        {archivedAt ? <section className="archive-notice" role="status">
          <Icon name="archive" size={18} />
          <div>
            <strong>{t("Archived on {date}", { date: day(archivedAt) })}</strong>
            <small>{archiveReason ? t.dynamic(archiveReason) : t("No reason given")}{selected?.application.archiveNote ? ` · “${selected.application.archiveNote}”` : ""}</small>
          </div>
        </section> : null}

        {selected ? <section className="portal-card profile-tabs-card">
          <nav className="portal-tabs" aria-label={t("Student details")}>{tabs.map(([id, label, count]) => <a key={id} href={href({ tab: id })} className={tab === id ? "active" : ""} aria-current={tab === id ? "page" : undefined}>{label}{count ? <span className="count">{count}</span> : null}</a>)}</nav>

          {tab === "journey" ? <>
            <div className="student-profile-progress"><div className="progress-bar" role="progressbar" aria-valuenow={selected.application.progress} aria-valuemin={0} aria-valuemax={100} aria-label={t("Journey progress")}><i style={{ width: `${selected.application.progress}%` }} /></div><small>{t("{done} of {total}", { done: phases.filter((phase) => phase.status === "COMPLETED").length, total: phases.length })}</small><EditStudentPhasesButton applicationId={selected.application.id} studentName={student.name} phases={phases.map((phase) => ({ id: phase.id, name: phase.name, order: phase.order, status: phase.status, priceCents: phase.priceCents, priceShared: Boolean(phase.priceShared), paymentStatuses: payments.filter((payment) => payment.phaseId === phase.id).map((payment) => payment.status) }))} /></div>
            <ol className="student-profile-list">
              {phases.map((phase) => <li key={phase.id} className={`is-${phase.status.toLowerCase()}`}>
                <span className="student-profile-step" aria-hidden="true">{phase.status === "COMPLETED" ? <Icon name="check" size={14} strokeWidth={2.4} /> : phase.order}</span>
                <div><strong>{t.dynamic(phase.name)}</strong><small>{phasePriceLine(phase, payments, t)}</small></div>
                <span className={`chip ${phase.status === "COMPLETED" ? "chip-green" : phase.status === "CURRENT" ? "chip-orange" : "chip-grey"}`}>{phase.status === "COMPLETED" ? t("Completed") : phase.status === "CURRENT" ? t("In progress") : t("Locked")}</span>
              </li>)}
            </ol>
          </> : null}

          {tab === "documents" ? documents.length ? <div className="student-profile-rows">
            {documents.map((document) => {
              const chip = documentStatusChip[document.status] ?? { label: document.status, tone: "grey" as const };
              return <div className="checklist-row" key={document.id}>
                <span className={`checklist-icon chip-${chip.tone}`} aria-hidden="true"><Icon name={document.status === "APPROVED" ? "check" : "documents"} size={18} /></span>
                <div className="checklist-text"><div className="checklist-title"><strong>{t.dynamic(document.name)}</strong><span className={`chip chip-${chip.tone}`}>{t.dynamic(chip.label)}</span></div>{document.advisorNote ? <small>“{document.advisorNote}”</small> : null}</div>
                {document.status === "PENDING_REVIEW" ? <DocumentReview documentId={document.id} documentName={document.name} studentName={student.name} /> : document.storageKey && document.status !== "REQUIRED" ? <a className="secondary-button" href={`/api/documents/${document.id}/download`} target="_blank" rel="noreferrer"><Icon name="eye" size={16} />{t("Open file")}</a> : null}
              </div>;
            })}
          </div> : <p className="student-profile-empty">{t("No documents yet")}</p> : null}

          {tab === "payments" ? <>
            <dl className="student-profile-totals"><div><dt>{t("Total paid")}</dt><dd>{formatEuro(paidCents, t)}</dd></div><div><dt>{t("Payments")}</dt><dd>{payments.length}</dd></div></dl>
            {payments.length ? <div className="student-profile-rows">
              {payments.slice().sort((left, right) => right.createdAt.localeCompare(left.createdAt)).map((payment) => {
                const chip = paymentStatusChip[payment.status] ?? { label: payment.status, tone: "grey" as const };
                const phase = phases.find((item) => item.id === payment.phaseId);
                return <div className="checklist-row" key={payment.id}>
                  <span className={`checklist-icon chip-${chip.tone}`} aria-hidden="true"><Icon name="payments" size={18} /></span>
                  <div className="checklist-text"><div className="checklist-title"><strong>{phase ? t.dynamic(phase.name) : t("Payment")}</strong><span className={`chip chip-${chip.tone}`}>{t.dynamic(chip.label)}</span></div><small>{formatEuro(payment.amountCents, t)} · {day(payment.paidAt ?? payment.createdAt)}</small></div>
                </div>;
              })}
            </div> : <p className="student-profile-empty">{t("No payments yet")}</p>}
            <a className="secondary-button student-profile-more" href={`/advisor/payments?applicationId=${encodeURIComponent(selected.application.id)}`}>{t("Manage payments")}<Icon name="chevronRight" size={16} /></a>
          </> : null}

          {tab === "calls" ? calls.upcoming.length || calls.past.length ? <div className="student-profile-rows">
            {[...calls.upcoming.map((call) => ({ ...call, when: "upcoming" as const })), ...calls.past.map((call) => ({ ...call, when: "past" as const }))].map((call) => {
              const label = call.when === "upcoming" ? t("Upcoming") : call.status === "COMPLETED" ? t("Held") : t("Missed");
              const tone = call.when === "upcoming" ? "blue" : call.status === "COMPLETED" ? "green" : "red";
              return <div className="checklist-row" key={call.id}>
                <span className={`checklist-icon chip-${tone}`} aria-hidden="true"><Icon name="video" size={18} /></span>
                <div className="checklist-text"><div className="checklist-title"><strong>{dateTime(call.startsAt)}</strong><span className={`chip chip-${tone}`}>{label}</span></div></div>
                {call.when === "upcoming" && call.meetingUrl ? <a className="primary-button" href={call.meetingUrl} target="_blank" rel="noreferrer"><Icon name="video" size={16} />{t("Join call")}</a> : null}
              </div>;
            })}
          </div> : <p className="student-profile-empty">{t("No calls yet")}</p> : null}

          {tab === "messages" ? <>
            {recentMessages.length ? <ol className="student-profile-messages">
              {recentMessages.map((message) => <li key={message.id} className={message.senderId === session.userId ? "is-mine" : ""}><p>{message.body}</p><small>{message.senderId === session.userId ? t("You") : message.senderName} · {dateTime(message.createdAt)}</small></li>)}
            </ol> : <p className="student-profile-empty">{t("No messages yet")}</p>}
            <a className="secondary-button student-profile-more" href={`/advisor/messages?studentId=${encodeURIComponent(student.id)}`}>{t("Open conversation")}<Icon name="chevronRight" size={16} /></a>
          </> : null}
        </section> : <EmptyStateCard icon="applications" title={t("No application yet")} description={t("{name} has an account but has not started an application.", { name: student.name })} />}
      </div>

      <aside className="admin-detail-side">
        <section className="portal-card side-card"><h2>{t("Personal details")}</h2><dl className="detail-list">
          <div><dt>{t("Email")}</dt><dd><a href={`mailto:${student.email}`} dir="ltr">{student.email}</a></dd></div>
          <div><dt>{t("Phone")}</dt><dd>{student.phone ? <a href={`tel:${student.phone.replace(/\s+/g, "")}`} dir="ltr">{student.phone}</a> : <span className="profile-muted">{t("Not filled")}</span>}</dd></div>
          <div><dt>{t("City")}</dt><dd>{student.city ?? <span className="profile-muted">{t("Not filled")}</span>}</dd></div>
          <div><dt>{t("Date of birth")}</dt><dd>{birthDate ? <>{birthDate}{age !== undefined ? <span className="profile-muted"> · {t("{age} years", { age })}</span> : null}</> : <span className="profile-muted">{t("Not filled")}</span>}</dd></div>
        </dl></section>
        {selected ? <section className="portal-card side-card"><h2>{t("Study destination")}</h2><dl className="detail-list">
          <div><dt>{t("Country")}</dt><dd>{selected.application.country ? t.dynamic(selected.application.country) : <span className="profile-muted">{t("Not filled")}</span>}</dd></div>
          <div><dt>{t("University")}</dt><dd>{selected.application.university ?? <span className="profile-muted">{t("Not filled")}</span>}</dd></div>
          {selected.application.programme ? <div><dt>{t("Programme")}</dt><dd>{selected.application.programme}</dd></div> : null}
          <div><dt>{t("Type of study")}</dt><dd>{studyType ? t.dynamic(studyType) : <span className="profile-muted">{t("Not filled")}</span>}</dd></div>
          <div><dt>{t("Date of application")}</dt><dd>{selected.application.applicationDate ? t.date(new Date(`${selected.application.applicationDate.slice(0, 10)}T00:00:00.000Z`), { dateStyle: "medium", timeZone: "UTC" }) : <span className="profile-muted">{t("Not filled")}</span>}</dd></div>
        </dl></section> : null}
        {"error" in deletion && deletion.error === "NOT_YOURS" ? null : <section className="portal-card side-card delete-student-card">
          <h2>{t("Delete student")}</h2>
          {"error" in deletion
            ? <p>{deletion.error === "HAS_PAYMENTS" ? t("This student has paid or processing payments, so their records are kept. Archive the application instead.") : t("Student not found")}</p>
            : <><p>{t("For test accounts. Removes the student and all their data for good.")}</p><DeleteStudentButton studentId={student.id} studentName={student.name} studentEmail={student.email} /></>}
        </section>}
      </aside>
    </div>
  </>);
}
