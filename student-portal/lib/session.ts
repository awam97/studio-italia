import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import type { Role } from "./roles";

const cookieName = "studio-italia-session";
const sessionDurationSeconds = 60 * 60 * 8;
const localSessionSecret = "local-development-session-secret-change-before-launch";

type SessionPayload = { userId: string; role: Role; expiresAt: number };

function getSessionSecret() {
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

export function createSession(userId: string, role: Role): string {
  return encode({ userId, role, expiresAt: Date.now() + sessionDurationSeconds * 1000 });
}

export async function getSession(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(cookieName)?.value;
  return token ? decode(token) : null;
}

export async function getAuthenticatedSession(): Promise<SessionPayload | null> {
  const session = await getSession();
  if (!session || process.env.NODE_ENV !== "production") return session;
  const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { role: true } });
  const currentRole = user?.role === "STUDENT" ? "student" : user?.role === "ADVISOR_ADMIN" ? "advisor_admin" : user?.role === "IT_ADMIN" ? "it_admin" : null;
  return currentRole === session.role ? session : null;
}

export async function requireSession(expectedRole?: Role): Promise<SessionPayload> {
  const session = await getAuthenticatedSession();
  if (!session || (expectedRole && session.role !== expectedRole)) redirect("/login");
  return session;
}

export const sessionCookie = {
  name: cookieName,
  options: { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: sessionDurationSeconds },
};
