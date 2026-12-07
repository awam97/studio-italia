import nodemailer from "nodemailer";
import { getSmtpSettings, isSmtpConfigured, type SmtpSettings } from "./portal-settings";
import { localeDir, type Locale } from "./i18n/config";
import { absoluteUrl } from "./site";

export type EmailMessage = { to: string; subject: string; text: string; html?: string };
export type EmailResult = { sent: true } | { sent: false; reason: "NOT_CONFIGURED" | "FAILED"; detail?: string };

function createTransport(settings: SmtpSettings) {
  return nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.security === "tls",
    requireTLS: settings.security === "starttls",
    ignoreTLS: settings.security === "none",
    auth: settings.username ? { user: settings.username, pass: settings.password } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}

export async function sendEmail(message: EmailMessage, settingsOverride?: SmtpSettings): Promise<EmailResult> {
  const settings = settingsOverride ?? await getSmtpSettings();
  if (!isSmtpConfigured(settings)) return { sent: false, reason: "NOT_CONFIGURED" };
  try {
    await createTransport(settings).sendMail({
      from: { name: settings.fromName || "Studio Italia", address: settings.fromEmail },
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    return { sent: true };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown SMTP error";
    console.error("[email] SMTP send failed:", detail);
    return { sent: false, reason: "FAILED", detail };
  }
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

// A simple branded layout shared by every portal email. Arabic emails read right to left in IBM Plex Sans Arabic.
export function renderEmail({ heading, paragraphs, action, locale = "en" }: { heading: string; paragraphs: string[]; action?: { label: string; url: string }; locale?: Locale }) {
  const dir = localeDir(locale);
  const align = dir === "rtl" ? "right" : "left";
  const fonts = locale === "ar"
    ? { link: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600&display=swap", body: "'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif", heading: "'IBM Plex Sans Arabic',Tahoma,Arial,sans-serif" }
    : { link: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;600&display=swap", body: "Inter,Arial,Helvetica,sans-serif", heading: "Fraunces,Georgia,serif" };
  const text = [heading, "", ...paragraphs, ...(action ? ["", `${action.label}: ${action.url}`] : []), "", "Studio Italia"].join("\n");
  const button = action ? `<p style="margin:28px 0"><a href="${escapeHtml(action.url)}" style="background:#ed8b45;border-radius:8px;color:#ffffff;display:inline-block;font-weight:700;padding:12px 20px;text-decoration:none">${escapeHtml(action.label)}</a></p>` : "";
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><head><meta charset="utf-8"><link href="${fonts.link}" rel="stylesheet"></head><body dir="${dir}" style="background:#f5f7fa;margin:0;padding:24px;font-family:${fonts.body};color:#102b45;text-align:${align}"><table role="presentation" dir="${dir}" width="100%" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e3e8ee;border-radius:12px"><tr><td dir="ltr" style="background:#102b45;border-radius:12px 12px 0 0;color:#ffffff;font-family:Fraunces,Georgia,serif;font-size:17px;font-weight:600;padding:16px 28px;text-align:${align}"><img src="${absoluteUrl("/madavia-email-logo.png")}" alt="Madavia" width="140" height="35" style="display:inline-block;border:0;height:35px;width:140px"></td></tr><tr><td style="padding:28px;text-align:${align}"><h1 style="font-family:${fonts.heading};font-size:22px;font-weight:600;margin:0 0 14px">${escapeHtml(heading)}</h1>${paragraphs.map((paragraph) => `<p style="font-size:${locale === "ar" ? 15 : 14}px;line-height:1.7;margin:0 0 12px">${escapeHtml(paragraph)}</p>`).join("")}${button}</td></tr></table></body></html>`;
  return { text, html };
}

export function getAppUrl(request?: Request) {
  const configured = process.env.APP_URL?.replace(/\/$/, "");
  if (configured?.startsWith("http")) return configured;
  return request ? new URL(request.url).origin : "http://localhost:3000";
}
