import { after } from "next/server";
import { findMeetLink } from "./appointment-meet";
import { getAppUrl, renderEmail, sendEmail } from "./email";
import { getSmtpSettings, isSmtpConfigured } from "./portal-settings";
import { prisma } from "./prisma";
import { createTranslator, type Translate } from "./i18n/translate";
import { translateNotificationMessage } from "./i18n/notification-text";
import { toLocale } from "./user-locale";
import type { Locale } from "./i18n/config";

export type NotificationEmail = { userId: string; title: string; message: string; relatedType?: string; relatedId?: string };

type Recipient = { email: string; name: string; role: "student" | "advisor_admin" | "it_admin"; locale: Locale };

async function getRecipients(userIds: string[]): Promise<Map<string, Recipient>> {
  if (process.env.NODE_ENV === "production") {
    const users = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true, name: true, role: true, locale: true } });
    return new Map(users.map((user) => [user.id, { email: user.email, name: user.name, role: user.role === "STUDENT" ? "student" : user.role === "IT_ADMIN" ? "it_admin" : "advisor_admin", locale: toLocale(user.locale) }]));
  }
  const { readLocalData } = await import("./local-repository");
  const data = await readLocalData();
  return new Map(data.users.filter((user) => userIds.includes(user.id)).map((user) => [user.id, { email: user.email, name: user.name, role: user.role, locale: toLocale(user.locale) }]));
}

function linkFor(t: Translate, recipient: Recipient, relatedType?: string) {
  const base = getAppUrl();
  if (relatedType === "Appointment" && recipient.role !== "it_admin") return { label: t("Open calls"), url: `${base}/${recipient.role === "student" ? "student" : "advisor"}/appointments` };
  if (relatedType === "Payment" && recipient.role !== "it_admin") return { label: t("Open payments"), url: `${base}/${recipient.role === "student" ? "student" : "advisor"}/payments` };
  if (relatedType === "Message" && recipient.role !== "it_admin") return { label: t("Open messages"), url: `${base}/${recipient.role === "student" ? "student" : "advisor"}/messages` };
  return { label: t("Open the portal"), url: `${base}/notifications` };
}

export async function sendNotificationEmails(items: NotificationEmail[]) {
  const settings = await getSmtpSettings();
  if (!isSmtpConfigured(settings) || !settings.notificationEmails) return;
  const recipients = await getRecipients([...new Set(items.map((item) => item.userId))]);
  for (const item of items) {
    const recipient = recipients.get(item.userId);
    // Demo accounts use the reserved .local domain and cannot receive email.
    if (!recipient || recipient.email.endsWith(".local")) continue;
    const firstName = recipient.name.split(" ")[0] || recipient.name;
    // A call with a Google Meet link gets a "Join Google Meet" button instead of the portal link.
    // Each email is written in the language the recipient last chose in the portal.
    const t = createTranslator(recipient.locale);
    const meetingUrl = findMeetLink(item.message);
    const message = translateNotificationMessage(t, item.message, { withMeetLink: !meetingUrl });
    const title = t.dynamic(item.title);
    const { text, html } = renderEmail({ locale: recipient.locale, heading: title, paragraphs: [t("Hi {name},", { name: firstName }), message], action: meetingUrl ? { label: t("Join Google Meet"), url: meetingUrl } : linkFor(t, recipient, item.relatedType) });
    await sendEmail({ to: recipient.email, subject: item.title.includes("Studio Italia") ? title : t("{title} · Studio Italia", { title }), text, html }, settings);
  }
}

/** Emails each new notification and pushes it to the recipient's phones (lib/push.ts), after the response. */
export function scheduleNotificationEmails(items: NotificationEmail[]) {
  const task = () => Promise.all([
    sendNotificationEmails(items).catch((error) => console.error("[email] Notification emails failed:", error)),
    import("./push").then(({ sendNotificationPushes }) => sendNotificationPushes(items)).catch((error) => console.error("[push] Push notifications failed:", error)),
  ]);
  try {
    after(task);
  } catch {
    // Outside a request (scripts, tests): send in the background instead.
    void task();
  }
}
