import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "./roles";

const cookieName = "studio-italia-session";
const sessionSecret = process.env.SESSION_SECRET ?? "local-development-session-secret-change-before-launch";
const sessionDurationSeconds = 60 * 60 * 8;

type SessionPayload = { userId: string; role: Role; expiresAt: number };

function sign(value: string): string {
  return createHmac("sha256", sessionSecret).update(value).digest("base64url");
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

export async function requireSession(expectedRole?: Role): Promise<SessionPayload> {
  const session = await getSession();
  if (!session || (expectedRole && session.role !== expectedRole)) redirect("/login");
  return session;
}

export const sessionCookie = {
  name: cookieName,
  options: { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: sessionDurationSeconds },
};
