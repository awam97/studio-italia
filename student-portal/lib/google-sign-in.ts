import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { getAppUrl } from "./email";
import { isGoogleMeetConfigured } from "./google-calendar";
import { hashPassword } from "./password";
import { prisma } from "./prisma";
import type { Role } from "./roles";

// "Continue with Google" for the login and register pages. Uses the same free
// Google OAuth client as Google Meet, with only the basic openid/email/profile
// scopes. Existing accounts sign in with their own role; a new email always
// becomes a student account (advisors are created by the IT admin).

export const GOOGLE_SIGN_IN_COOKIE = "studio-italia-google-sign-in";

export function isGoogleSignInConfigured() {
  return isGoogleMeetConfigured();
}

export function getSignInRedirectUri() {
  return `${getAppUrl()}/api/auth/google/callback`;
}

export function buildSignInUrl(state: string) {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID?.trim() ?? "",
    redirect_uri: getSignInRedirectUri(),
    response_type: "code",
    scope: "openid email profile",
    prompt: "select_account",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export type GoogleProfile = { email: string; name: string };

/** Exchanges the code for an ID token and returns the verified email and name, or null. */
export async function exchangeSignInCode(code: string): Promise<GoogleProfile | null> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID?.trim() ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "", redirect_uri: getSignInRedirectUri(), grant_type: "authorization_code" }),
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  }).catch(() => null);
  if (!response?.ok) {
    console.error("[google] Sign-in code exchange failed:", response?.status);
    return null;
  }
  const tokens = (await response.json()) as { id_token?: string };
  try {
    // The ID token came straight from Google's token endpoint over TLS, so its
    // claims can be read without checking the signature. Still check who it is for.
    const claims = JSON.parse(Buffer.from(tokens.id_token?.split(".")[1] ?? "", "base64url").toString("utf8")) as { email?: string; email_verified?: boolean; name?: string; aud?: string; iss?: string; exp?: number };
    if (claims.aud !== process.env.GOOGLE_CLIENT_ID?.trim()) return null;
    if (claims.iss !== "https://accounts.google.com" && claims.iss !== "accounts.google.com") return null;
    if (!claims.email || claims.email_verified !== true || !claims.exp || claims.exp * 1000 < Date.now()) return null;
    const email = claims.email.trim().toLowerCase();
    return { email, name: claims.name?.trim().slice(0, 120) || email.split("@")[0] };
  } catch {
    return null;
  }
}

function toRole(role: string): Role {
  return role === "STUDENT" || role === "student" ? "student" : role === "IT_ADMIN" || role === "it_admin" ? "it_admin" : "advisor_admin";
}

/** Finds the account for this Google email, or creates a student account. */
export async function findOrCreateGoogleUser(profile: GoogleProfile): Promise<{ id: string; role: Role; created: boolean }> {
  // A random password nobody knows; the student can set one with "Forgot password".
  const passwordHash = hashPassword(`${randomUUID()}-${randomUUID()}`);
  if (process.env.NODE_ENV === "production") {
    const existing = await prisma.user.findUnique({ where: { email: profile.email }, select: { id: true, role: true } });
    if (existing) {
      await prisma.auditLog.create({ data: { actorId: existing.id, action: "SIGNED_IN_WITH_GOOGLE", entity: "User", entityId: existing.id } });
      return { id: existing.id, role: toRole(existing.role), created: false };
    }
    try {
      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({ data: { name: profile.name, email: profile.email, passwordHash, role: "STUDENT" }, select: { id: true } });
        await tx.notification.create({ data: { userId: user.id, title: "Welcome to Studio Italia", message: "Start your first study application from your dashboard." } });
        await tx.auditLog.create({ data: { actorId: user.id, action: "STUDENT_REGISTERED_WITH_GOOGLE", entity: "User", entityId: user.id } });
        return user;
      });
      return { id: created.id, role: "student", created: true };
    } catch (error) {
      // Two sign-ins at once: the other one created the account.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return findOrCreateGoogleUser(profile);
      throw error;
    }
  }
  const { readLocalData, saveLocalData } = await import("./local-repository");
  const data = await readLocalData();
  const existing = data.users.find((user) => user.email.toLowerCase() === profile.email);
  if (existing) return { id: existing.id, role: existing.role, created: false };
  const id = `student-${randomUUID()}`;
  data.users.push({ id, name: profile.name, email: profile.email, role: "student", passwordHash });
  data.notifications.push({ id: `notification-${randomUUID()}`, userId: id, title: "Welcome to Studio Italia", message: "Start your first study application from your dashboard.", read: false });
  data.auditLogs.push({ id: `audit-${randomUUID()}`, actorId: id, action: "STUDENT_REGISTERED_WITH_GOOGLE", entity: "User", entityId: id, createdAt: new Date().toISOString() });
  await saveLocalData(data);
  return { id, role: "student", created: true };
}
