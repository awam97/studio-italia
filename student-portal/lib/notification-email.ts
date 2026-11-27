import { after } from "next/server";
import { findMeetLink } from "./appointment-meet";
import { getAppUrl, renderEmail, sendEmail } from "./email";
import { getSmtpSettings, isSmtpConfigured } from "./portal-settings";
import { prisma } from "./prisma";

export type NotificationEmail = { userId: string; title: string; message: string; relatedType?: string };

type Recipient = { email: string; name: string; role: "student" | "advisor_admin" | "it_admin" };

async function getRecipients(userIds: string[]): Promise<Map<string, Recipient>> {
  if (process.env.NODE_ENV === "production") {
    const users = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true, name: true, role: true } });
    return new Map(users.map((user) => [user.id, { email: user.email, name: user.name, role: user.role === "STUDENT" ? "student" : user.role === "IT_ADMIN" ? "it_admin" : "advisor_admin" }]));
  }
  const { readLocalData } = await import("./local-repository");
  const data = await readLocalData();
  return new Map(data.users.filter((user) => userIds.includes(user.id)).map((user) => [user.id, { email: user.email, name: user.name, role: user.role }]));
}

function linkFor(recipient: Recipient, relatedType?: string) {
  const base = getAppUrl();
  if (relatedType === "Appointment" && recipient.role !== "it_admin") return { label: "Open calls", url: `${base}/${recipient.role === "student" ? "student" : "advisor"}/appointments` };
  if (relatedType === "Message" && recipient.role !== "it_admin") return { label: "Open messages", url: `${base}/${recipient.role === "student" ? "student" : "advisor"}/messages` };
  return { label: "Open the portal", url: `${base}/notifications` };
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
    const meetingUrl = findMeetLink(item.message);
    const message = meetingUrl ? item.message.replace(/\s*Join on Google Meet: \S+/, "").trim() : item.message;
    const { text, html } = renderEmail({ heading: item.title, paragraphs: [`Hi ${firstName},`, message], action: meetingUrl ? { label: "Join Google Meet", url: meetingUrl } : linkFor(recipient, item.relatedType) });
    await sendEmail({ to: recipient.email, subject: item.title.includes("Studio Italia") ? item.title : `${item.title} · Studio Italia`, text, html }, settings);
  }
}

export function scheduleNotificationEmails(items: NotificationEmail[]) {
  const task = () => sendNotificationEmails(items).catch((error) => console.error("[email] Notification emails failed:", error));
  try {
    after(task);
  } catch {
    // Outside a request (scripts, tests): send in the background instead.
    void task();
  }
}
