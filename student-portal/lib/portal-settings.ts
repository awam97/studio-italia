import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { prisma } from "./prisma";
import { getSessionSecret } from "./session";

// SMTP settings are filled in by the IT admin on Settings and stored as one
// PortalSetting row. The password is encrypted at rest with a key derived from
// SESSION_SECRET, and it is never sent back to the browser.

export type SmtpSecurity = "tls" | "starttls" | "none";

export type SmtpSettings = {
  host: string;
  port: number;
  security: SmtpSecurity;
  username: string;
  password: string;
  fromName: string;
  fromEmail: string;
  notificationEmails: boolean;
};

export type PublicSmtpSettings = Omit<SmtpSettings, "password"> & { hasPassword: boolean; configured: boolean };

const SMTP_KEY = "smtp";

export const DEFAULT_SMTP_SETTINGS: SmtpSettings = { host: "", port: 587, security: "starttls", username: "", password: "", fromName: "Studio Italia", fromEmail: "", notificationEmails: true };

function encryptionKey() {
  return createHash("sha256").update(`studio-italia:smtp:${getSessionSecret()}`).digest();
}

function encrypt(value: string) {
  if (!value) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${encrypted.toString("base64url")}`;
}

function decrypt(value: string) {
  if (!value) return "";
  try {
    const [version, iv, tag, encrypted] = value.split(":");
    if (version !== "v1" || !iv || !tag || !encrypted) return "";
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(encrypted, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    // SESSION_SECRET changed since the password was saved: treat it as missing.
    return "";
  }
}

async function readSetting(key: string) {
  if (process.env.NODE_ENV === "production") return (await prisma.portalSetting.findUnique({ where: { key } }))?.value;
  const { readLocalData } = await import("./local-repository");
  return (await readLocalData()).settings?.[key];
}

async function writeSetting(key: string, value: string) {
  if (process.env.NODE_ENV === "production") {
    await prisma.portalSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
    return;
  }
  const { readLocalData, saveLocalData } = await import("./local-repository");
  const data = await readLocalData();
  data.settings = { ...data.settings, [key]: value };
  await saveLocalData(data);
}

export async function getSmtpSettings(): Promise<SmtpSettings> {
  const raw = await readSetting(SMTP_KEY);
  if (!raw) return { ...DEFAULT_SMTP_SETTINGS };
  try {
    const stored = JSON.parse(raw) as Partial<SmtpSettings> & { encryptedPassword?: string };
    return {
      ...DEFAULT_SMTP_SETTINGS,
      host: stored.host ?? "",
      port: Number(stored.port) || DEFAULT_SMTP_SETTINGS.port,
      security: stored.security === "tls" || stored.security === "none" ? stored.security : "starttls",
      username: stored.username ?? "",
      password: decrypt(stored.encryptedPassword ?? ""),
      fromName: stored.fromName ?? DEFAULT_SMTP_SETTINGS.fromName,
      fromEmail: stored.fromEmail ?? "",
      notificationEmails: stored.notificationEmails !== false,
    };
  } catch {
    return { ...DEFAULT_SMTP_SETTINGS };
  }
}

export function isSmtpConfigured(settings: SmtpSettings) {
  return Boolean(settings.host && settings.port && settings.fromEmail);
}

export function toPublicSmtpSettings(settings: SmtpSettings): PublicSmtpSettings {
  const { password, ...rest } = settings;
  return { ...rest, hasPassword: Boolean(password), configured: isSmtpConfigured(settings) };
}

// A blank password keeps the saved one; clearPassword removes it.
export async function saveSmtpSettings(input: Omit<SmtpSettings, "password"> & { password?: string; clearPassword?: boolean }) {
  const current = await getSmtpSettings();
  const password = input.clearPassword ? "" : input.password ? input.password : current.password;
  const { password: _ignored, clearPassword: _clear, ...fields } = input;
  await writeSetting(SMTP_KEY, JSON.stringify({ ...fields, encryptedPassword: encrypt(password) }));
  return getSmtpSettings();
}
