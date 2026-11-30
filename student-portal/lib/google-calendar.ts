import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getAppUrl } from "./email";
import { prisma } from "./prisma";
import { openSecret, sealSecret } from "./secret-box";
import { getSessionSecret } from "./session";

// Google Meet links for consulting calls. Each advisor connects their own
// (free) Google account once; the portal then creates an event with a Meet
// link on that advisor's primary calendar for every booked call. Only the
// calendar.events scope is requested, plus openid/email to show which
// account is connected. Talks to Google's REST endpoints with fetch, so no
// extra dependency is needed.

export const GOOGLE_CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const SCOPES = ["openid", "email", GOOGLE_CALENDAR_SCOPE];
const SECRET_PURPOSE = "google-calendar";
const REQUEST_TIMEOUT_MS = 8000;

export type GoogleConnection = { googleEmail: string; needsReconnect: boolean; connectedAt: string };
type StoredConnection = GoogleConnection & { userId: string; encryptedRefreshToken: string };

export function isGoogleMeetConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

export function getGoogleRedirectUri() {
  return `${getAppUrl()}/api/advisor/google/callback`;
}

// ---------------------------------------------------------------------------
// OAuth state: signed with SESSION_SECRET and bound to a cookie nonce, so the
// callback only accepts a flow that this browser and this advisor started.

export const GOOGLE_STATE_COOKIE = "studio-italia-google-oauth";

function signState(value: string) {
  return createHmac("sha256", getSessionSecret()).update(`google-oauth:${value}`).digest("base64url");
}

/** Signs any small payload into an OAuth state value plus a nonce for a cookie. */
export function createSignedState(data: Record<string, unknown>) {
  const nonce = randomBytes(18).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ ...data, nonce, expiresAt: Date.now() + 10 * 60 * 1000 })).toString("base64url");
  return { state: `${payload}.${signState(payload)}`, nonce };
}

/** Returns the payload when the state is genuine, unexpired and matches the cookie nonce. */
export function readSignedState(state: string | null, cookieNonce: string | undefined): Record<string, unknown> | null {
  if (!state || !cookieNonce) return null;
  const [payload, signature] = state.split(".");
  if (!payload || !signature) return null;
  const expected = signState(payload);
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>;
    return parsed.nonce === cookieNonce && typeof parsed.expiresAt === "number" && parsed.expiresAt > Date.now() ? parsed : null;
  } catch {
    return null;
  }
}

export function createOAuthState(userId: string, fromApp = false) {
  return createSignedState(fromApp ? { userId, app: true } : { userId });
}

// The mobile app opens "Connect Google" in the phone's browser, which has no portal session.
// The app asks for a short-lived signed link first; the link stands in for the session once.
const APP_LINK_TTL_MS = 5 * 60 * 1000;

function signAppLink(value: string) {
  return createHmac("sha256", getSessionSecret()).update(`google-app-link:${value}`).digest("base64url");
}

export function createAppConnectToken(userId: string) {
  const payload = Buffer.from(JSON.stringify({ userId, expiresAt: Date.now() + APP_LINK_TTL_MS })).toString("base64url");
  return `${payload}.${signAppLink(payload)}`;
}

/** The advisor's user id when the token is genuine and unexpired. */
export function readAppConnectToken(token: string | null): string | null {
  if (!token || token.length > 600) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = signAppLink(payload);
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { userId?: unknown; expiresAt?: unknown };
    return typeof parsed.userId === "string" && typeof parsed.expiresAt === "number" && parsed.expiresAt > Date.now() ? parsed.userId : null;
  } catch {
    return null;
  }
}

export function verifyOAuthState(state: string | null, cookieNonce: string | undefined, userId: string) {
  return readSignedState(state, cookieNonce)?.userId === userId;
}

export function buildGoogleAuthUrl(state: string, loginHint?: string) {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID?.trim() ?? "",
    redirect_uri: getGoogleRedirectUri(),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    // Always ask for consent so Google returns a refresh token, even on a reconnect.
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  if (loginHint) params.set("login_hint", loginHint);
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

async function googleFetch(url: string, init: RequestInit = {}) {
  return fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS), cache: "no-store" });
}

export type CodeExchangeResult = { ok: true; refreshToken: string; accessToken: string; expiresIn: number; email: string } | { ok: false; reason: "NO_CALENDAR_SCOPE" | "NO_REFRESH_TOKEN" | "FAILED" };

export async function exchangeAuthorizationCode(code: string): Promise<CodeExchangeResult> {
  const response = await googleFetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID?.trim() ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "", redirect_uri: getGoogleRedirectUri(), grant_type: "authorization_code" }),
  }).catch(() => null);
  if (!response?.ok) {
    console.error("[google] Code exchange failed:", response?.status, await response?.text().catch(() => ""));
    return { ok: false, reason: "FAILED" };
  }
  const tokens = (await response.json()) as { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; id_token?: string };
  // Google lets people untick the calendar permission on the consent screen.
  if (!tokens.scope?.split(" ").includes(GOOGLE_CALENDAR_SCOPE)) return { ok: false, reason: "NO_CALENDAR_SCOPE" };
  if (!tokens.refresh_token || !tokens.access_token) return { ok: false, reason: "NO_REFRESH_TOKEN" };
  return { ok: true, refreshToken: tokens.refresh_token, accessToken: tokens.access_token, expiresIn: tokens.expires_in ?? 3600, email: emailFromIdToken(tokens.id_token) };
}

function emailFromIdToken(idToken?: string) {
  // The ID token came straight from Google's token endpoint over TLS, so its
  // payload can be read without verifying the signature.
  try {
    const payload = JSON.parse(Buffer.from(idToken?.split(".")[1] ?? "", "base64url").toString("utf8")) as { email?: string };
    return payload.email ?? "Google account";
  } catch {
    return "Google account";
  }
}

export async function revokeGoogleToken(token: string) {
  await googleFetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" } }).catch(() => null);
}

// ---------------------------------------------------------------------------
// Connection storage (Postgres in production, the local JSON file otherwise).

async function readStoredConnection(userId: string): Promise<StoredConnection | null> {
  if (process.env.NODE_ENV === "production") {
    const row = await prisma.googleCalendarConnection.findUnique({ where: { userId } });
    return row ? { userId: row.userId, googleEmail: row.googleEmail, encryptedRefreshToken: row.encryptedRefreshToken, needsReconnect: row.needsReconnect, connectedAt: row.connectedAt.toISOString() } : null;
  }
  const { readLocalData } = await import("./local-repository");
  return (await readLocalData()).googleConnections?.find((item) => item.userId === userId) ?? null;
}

export async function getGoogleConnection(userId: string): Promise<GoogleConnection | null> {
  const stored = await readStoredConnection(userId);
  return stored ? { googleEmail: stored.googleEmail, needsReconnect: stored.needsReconnect, connectedAt: stored.connectedAt } : null;
}

export async function saveGoogleConnection(userId: string, googleEmail: string, refreshToken: string) {
  const encryptedRefreshToken = sealSecret(SECRET_PURPOSE, refreshToken);
  accessTokens.delete(userId);
  if (process.env.NODE_ENV === "production") {
    await prisma.googleCalendarConnection.upsert({ where: { userId }, create: { userId, googleEmail, encryptedRefreshToken }, update: { googleEmail, encryptedRefreshToken, needsReconnect: false, connectedAt: new Date() } });
    await prisma.auditLog.create({ data: { actorId: userId, action: "GOOGLE_CALENDAR_CONNECTED", entity: "User", entityId: userId } });
    return;
  }
  const { readLocalData, saveLocalData } = await import("./local-repository");
  const data = await readLocalData();
  data.googleConnections = [...(data.googleConnections ?? []).filter((item) => item.userId !== userId), { userId, googleEmail, encryptedRefreshToken, needsReconnect: false, connectedAt: new Date().toISOString() }];
  data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: userId, action: "GOOGLE_CALENDAR_CONNECTED", entity: "User", entityId: userId, createdAt: new Date().toISOString() });
  await saveLocalData(data);
}

export async function deleteGoogleConnection(userId: string) {
  const stored = await readStoredConnection(userId);
  accessTokens.delete(userId);
  if (!stored) return;
  const refreshToken = openSecret(SECRET_PURPOSE, stored.encryptedRefreshToken);
  if (process.env.NODE_ENV === "production") {
    await prisma.googleCalendarConnection.delete({ where: { userId } }).catch(() => null);
    await prisma.auditLog.create({ data: { actorId: userId, action: "GOOGLE_CALENDAR_DISCONNECTED", entity: "User", entityId: userId } });
  } else {
    const { readLocalData, saveLocalData } = await import("./local-repository");
    const data = await readLocalData();
    data.googleConnections = (data.googleConnections ?? []).filter((item) => item.userId !== userId);
    data.auditLogs.push({ id: `audit-${Date.now()}`, actorId: userId, action: "GOOGLE_CALENDAR_DISCONNECTED", entity: "User", entityId: userId, createdAt: new Date().toISOString() });
    await saveLocalData(data);
  }
  if (refreshToken) await revokeGoogleToken(refreshToken);
}

async function markNeedsReconnect(userId: string) {
  accessTokens.delete(userId);
  if (process.env.NODE_ENV === "production") {
    const updated = await prisma.googleCalendarConnection.updateMany({ where: { userId, needsReconnect: false }, data: { needsReconnect: true } });
    if (updated.count) await prisma.notification.create({ data: { userId, title: "Reconnect Google Calendar", message: "Google stopped accepting the portal's access to your calendar, so new calls won't get a Google Meet link. Open Calls and reconnect your Google account.", relatedType: "Appointment" } });
    return;
  }
  const { readLocalData, saveLocalData } = await import("./local-repository");
  const data = await readLocalData();
  const connection = data.googleConnections?.find((item) => item.userId === userId);
  if (!connection || connection.needsReconnect) return;
  connection.needsReconnect = true;
  data.notifications.push({ id: `notification-${Date.now()}-reconnect`, userId, title: "Reconnect Google Calendar", message: "Google stopped accepting the portal's access to your calendar, so new calls won't get a Google Meet link. Open Calls and reconnect your Google account.", read: false, relatedType: "Appointment" });
  await saveLocalData(data);
}

// ---------------------------------------------------------------------------
// Access tokens are short-lived (1 hour); keep them in memory per advisor.

const accessTokens = new Map<string, { token: string; expiresAt: number }>();

export function rememberAccessToken(userId: string, token: string, expiresIn: number) {
  accessTokens.set(userId, { token, expiresAt: Date.now() + (expiresIn - 60) * 1000 });
}

async function getAccessToken(userId: string): Promise<string | null> {
  if (!isGoogleMeetConfigured()) return null;
  // Check the stored connection first: another server instance may have
  // disconnected it since this one cached a token.
  const stored = await readStoredConnection(userId);
  if (!stored || stored.needsReconnect) { accessTokens.delete(userId); return null; }
  const cached = accessTokens.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached.token;
  const refreshToken = openSecret(SECRET_PURPOSE, stored.encryptedRefreshToken);
  if (!refreshToken) { await markNeedsReconnect(userId); return null; }
  const response = await googleFetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID?.trim() ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "", refresh_token: refreshToken, grant_type: "refresh_token" }),
  }).catch(() => null);
  if (!response) return null;
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    // invalid_grant: the advisor revoked access, changed their password, or the
    // OAuth app is still in "Testing" and the 7-day token expired.
    if (body.error === "invalid_grant") await markNeedsReconnect(userId);
    else console.error("[google] Token refresh failed:", response.status, body.error);
    return null;
  }
  const tokens = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!tokens.access_token) return null;
  rememberAccessToken(userId, tokens.access_token, tokens.expires_in ?? 3600);
  return tokens.access_token;
}

// ---------------------------------------------------------------------------
// Calendar events with a Meet link.

export type MeetEventInput = { advisorId: string; requestId: string; startsAt: string; endsAt: string; summary: string; description: string; attendeeEmails: string[] };
type CalendarEvent = { id?: string; hangoutLink?: string; conferenceData?: { createRequest?: { status?: { statusCode?: string } }; entryPoints?: Array<{ entryPointType?: string; uri?: string }> } };

function meetLinkOf(event: CalendarEvent) {
  return event.hangoutLink ?? event.conferenceData?.entryPoints?.find((entry) => entry.entryPointType === "video")?.uri;
}

export async function createMeetEvent(input: MeetEventInput): Promise<{ eventId: string; meetingUrl: string } | null> {
  const token = await getAccessToken(input.advisorId);
  if (!token) return null;
  const body = {
    summary: input.summary,
    description: input.description,
    start: { dateTime: new Date(input.startsAt).toISOString(), timeZone: "Europe/Rome" },
    end: { dateTime: new Date(input.endsAt).toISOString(), timeZone: "Europe/Rome" },
    // Listing the student lets them join without waiting to be let in. The
    // portal sends its own email, so Google is told not to send invitations.
    attendees: input.attendeeEmails.filter((email) => email && !email.endsWith(".local")).map((email) => ({ email })),
    conferenceData: { createRequest: { requestId: input.requestId, conferenceSolutionKey: { type: "hangoutsMeet" } } },
    reminders: { useDefault: true },
  };
  const response = await googleFetch("https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=none", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch((error) => { console.error("[google] Event request failed:", error); return null; });
  if (!response) return null;
  if (response.status === 401) { accessTokens.delete(input.advisorId); return null; }
  if (!response.ok) { console.error("[google] Event create failed:", response.status, await response.text().catch(() => "")); return null; }
  let event = (await response.json()) as CalendarEvent;
  const eventId = event.id;
  if (!eventId) return null;
  // Meet links are usually ready at once; if Google is still creating it, check again briefly.
  for (let attempt = 0; attempt < 3 && !meetLinkOf(event) && event.conferenceData?.createRequest?.status?.statusCode === "pending"; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 700));
    const again = await googleFetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    if (again?.ok) event = (await again.json()) as CalendarEvent;
  }
  const meetingUrl = meetLinkOf(event);
  if (!meetingUrl) {
    await deleteMeetEvent(input.advisorId, eventId);
    return null;
  }
  return { eventId, meetingUrl };
}

export async function deleteMeetEvent(advisorId: string, eventId: string) {
  const token = await getAccessToken(advisorId);
  if (!token) return false;
  const response = await googleFetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=none`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
  // 404/410: the advisor already removed the event in Google Calendar.
  return Boolean(response && (response.ok || response.status === 404 || response.status === 410));
}
