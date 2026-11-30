import { createSign } from "node:crypto";
import { prisma } from "./prisma";
import { createTranslator } from "./i18n/translate";
import { translateNotificationMessage } from "./i18n/notification-text";
import { toLocale } from "./user-locale";
import type { NotificationEmail } from "./notification-email";

// Push notifications to the mobile app through Firebase Cloud Messaging (HTTP v1 API). Every notification the portal
// creates is pushed to the recipient's phones, in the language they last chose. Configure it with the Firebase
// project's service account key in FIREBASE_SERVICE_ACCOUNT (the JSON file, as is or base64-encoded). Without it
// nothing is pushed and everything else works as before.

type ServiceAccount = { project_id: string; client_email: string; private_key: string };
export type PushDevice = { userId: string; token: string; platform: string };

const CHANNEL_ID = "studio_italia_updates";

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) return null;
  try {
    const json = JSON.parse(raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8")) as Partial<ServiceAccount>;
    return json.project_id && json.client_email && json.private_key ? (json as ServiceAccount) : null;
  } catch {
    console.error("[push] FIREBASE_SERVICE_ACCOUNT is not valid JSON");
    return null;
  }
}

export function isPushConfigured() {
  return serviceAccount() !== null;
}

let cachedToken: { value: string; expiresAt: number; email: string } | null = null;

async function accessToken(account: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.email === account.client_email && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({ iss: account.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(account.private_key, "base64url");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
  });
  const data = (await response.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!response.ok || !data.access_token) throw new Error(`Google token request failed: ${data.error_description ?? response.status}`);
  cachedToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000, email: account.client_email };
  return data.access_token;
}

/** The FCM v1 message for one phone. Exported for tests. */
export function buildPushMessage(token: string, notification: { title: string; body: string; relatedType?: string; relatedId?: string }) {
  const data: Record<string, string> = {};
  if (notification.relatedType) data.relatedType = notification.relatedType;
  if (notification.relatedId) data.relatedId = notification.relatedId;
  return {
    message: {
      token,
      notification: { title: notification.title, body: notification.body },
      data,
      android: { priority: "HIGH", notification: { channel_id: CHANNEL_ID, ...(notification.relatedType ? { tag: notification.relatedType } : {}) } },
      apns: { payload: { aps: { sound: "default" } } },
    },
  };
}

// Device storage: Prisma in production, the local JSON file otherwise.
export async function savePushDevice(device: PushDevice) {
  if (process.env.NODE_ENV === "production") {
    await prisma.pushDevice.upsert({ where: { token: device.token }, create: device, update: { userId: device.userId, platform: device.platform } });
    return;
  }
  const { readLocalData, saveLocalData } = await import("./local-repository");
  const data = await readLocalData();
  data.pushDevices = [...(data.pushDevices ?? []).filter((item) => item.token !== device.token), { ...device, updatedAt: new Date().toISOString() }];
  await saveLocalData(data);
}

/** Removes a phone; with userId, only when it belongs to that person. */
export async function removePushDevice(token: string, userId?: string) {
  if (process.env.NODE_ENV === "production") {
    await prisma.pushDevice.deleteMany({ where: { token, ...(userId ? { userId } : {}) } });
    return;
  }
  const { readLocalData, saveLocalData } = await import("./local-repository");
  const data = await readLocalData();
  data.pushDevices = (data.pushDevices ?? []).filter((item) => item.token !== token || (userId !== undefined && item.userId !== userId));
  await saveLocalData(data);
}

async function devicesFor(userIds: string[]): Promise<Array<PushDevice & { locale: ReturnType<typeof toLocale> }>> {
  if (process.env.NODE_ENV === "production") {
    const devices = await prisma.pushDevice.findMany({ where: { userId: { in: userIds } }, include: { user: { select: { locale: true } } } });
    return devices.map((device) => ({ userId: device.userId, token: device.token, platform: device.platform, locale: toLocale(device.user.locale) }));
  }
  const { readLocalData } = await import("./local-repository");
  const data = await readLocalData();
  return (data.pushDevices ?? []).filter((device) => userIds.includes(device.userId)).map((device) => ({ ...device, locale: toLocale(data.users.find((user) => user.id === device.userId)?.locale) }));
}

export async function sendNotificationPushes(items: NotificationEmail[]) {
  const account = serviceAccount();
  if (!account || !items.length) return;
  const devices = await devicesFor([...new Set(items.map((item) => item.userId))]);
  if (!devices.length) return;
  const token = await accessToken(account);
  const url = `https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`;
  for (const item of items) {
    for (const device of devices.filter((entry) => entry.userId === item.userId)) {
      const t = createTranslator(device.locale);
      const body = buildPushMessage(device.token, { title: t.dynamic(item.title), body: translateNotificationMessage(t, item.message, { withMeetLink: false }), relatedType: item.relatedType, relatedId: item.relatedId });
      const response = await fetch(url, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(body) });
      if (response.ok) continue;
      const error = (await response.json().catch(() => ({}))) as { error?: { status?: string; message?: string; details?: Array<{ errorCode?: string }> } };
      const code = error.error?.details?.find((detail) => detail.errorCode)?.errorCode ?? error.error?.status;
      // The app was uninstalled or the token expired: forget this phone.
      if (code === "UNREGISTERED" || response.status === 404 || (code === "INVALID_ARGUMENT" && /token/i.test(error.error?.message ?? ""))) {
        await removePushDevice(device.token);
      } else {
        console.error(`[push] Sending failed (${response.status} ${code ?? ""}): ${error.error?.message ?? ""}`);
      }
    }
  }
}
