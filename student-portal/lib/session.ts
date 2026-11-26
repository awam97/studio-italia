import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import type { Role } from "./roles";

const cookieName = "studio-italia-session";
const sessionDurationSeconds = 60 * 60 * 8;
// "Keep me signed in" keeps the session for 30 days instead of 8 hours.
const rememberedSessionDurationSeconds = 60 * 60 * 24 * 30;
const localSessionSecret = "local-development-session-secret-change-before-launch";

type SessionPayload = { userId: string; role: Role; expiresAt: number };

export function getSessionSecret() {
  const configuredSecret = process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "production") {
    if (!configuredSecret || configuredSecret.length < 32 || configuredSecret.includes("replace-with")) throw new Error("SESSION_SECRET is not configured for production");
    return configuredSecret;
  }
  return configuredSecret ?? localSessionSecret;
}

function sign(value: string): string {
  return createHmac("sha256", getSessionSecret()).update(value).digest("base64url");
}

function encode(payload: SessionPayload): string {
  const value = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${value}.${sign(value)}`;
}

function decode(token: string): SessionPayload | null {
  const [value, signature] = token.split(".");
  if (!value || !signature) return null;
  const expected = sign(value);
  const valid = signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  if (!valid) return null;
  try {
    const payload = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as SessionPayload;
    if (!payload || typeof payload.userId !== "string" || !["student", "advisor_admin", "it_admin"].includes(payload.role) || !Number.isFinite(payload.expiresAt)) return null;
    return payload.expiresAt > Date.now() ? payload : null;
  } catch {
    return null;
  }
}

export function createSession(userId: string, role: Role, remember = false): string {
  return encode({ userId, role, expiresAt: Date.now() + (remember ? rememberedSessionDurationSeconds : sessionDurationSeconds) * 1000 });
}

export async function getSession(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(cookieName)?.value;
  return token ? decode(token) : null;
}

export type AuthenticatedSession = SessionPayload & { mustChangePassword: boolean };

export async function getAuthenticatedSession(): Promise<AuthenticatedSession | null> {
  const session = await getSession();
  if (!session) return null;
  if (process.env.NODE_ENV !== "production") {
    const { readLocalData } = await import("./local-repository");
    const user = (await readLocalData()).users.find((item) => item.id === session.userId);
    return { ...session, mustChangePassword: Boolean(user?.mustChangePassword) };
  }
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { role: true, mustChangePassword: true } });
  const currentRole = user?.role === "STUDENT" ? "student" : user?.role === "ADVISOR_ADMIN" ? "advisor_admin" : user?.role === "IT_ADMIN" ? "it_admin" : null;
  return user && currentRole === session.role ? { ...session, mustChangePassword: user.mustChangePassword } : null;
}

// Accounts created with a temporary password (by an advisor or IT admin) must
// choose their own password before they can use the portal. Pass
// allowPasswordChange only from the change-password page and its API.
export async function requireSession(expectedRole?: Role, options: { allowPasswordChange?: boolean } = {}): Promise<AuthenticatedSession> {
  const session = await getAuthenticatedSession();
  if (!session || (expectedRole && session.role !== expectedRole)) redirect("/login");
  if (session.mustChangePassword && !options.allowPasswordChange) redirect("/change-password");
  return session;
}

export function getHomePath(role: Role) {
  return role === "student" ? "/student" : role === "it_admin" ? "/it-admin" : "/advisor";
}

export const sessionCookie = {
  name: cookieName,
  options: { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: sessionDurationSeconds },
  rememberedOptions: { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: rememberedSessionDurationSeconds },
};
