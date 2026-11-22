import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { hashPassword } from "../../../../lib/password";
import { createSession, sessionCookie } from "../../../../lib/session";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as { accessToken?: string };
  if (!body.accessToken) return NextResponse.json({ error: "Google access token is required." }, { status: 400 });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) return NextResponse.json({ error: "Google sign-in is not configured." }, { status: 503 });
  const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: `Bearer ${body.accessToken}` }, cache: "no-store" });
  if (!userResponse.ok) return NextResponse.json({ error: "Google authentication was rejected." }, { status: 401 });
  const googleUser = await userResponse.json() as { email?: string; user_metadata?: { full_name?: string; name?: string } };
  const email = googleUser.email?.trim().toLowerCase();
  if (!email) return NextResponse.json({ error: "Google did not provide an email address." }, { status: 400 });
  const name = googleUser.user_metadata?.full_name ?? googleUser.user_metadata?.name ?? email.split("@")[0];
  if (process.env.NODE_ENV !== "production") return NextResponse.json({ error: "Google sign-in requires Supabase Auth configuration in this environment." }, { status: 503 });
  const user = await prisma.user.upsert({ where: { email }, update: { name }, create: { email, name, role: "STUDENT", passwordHash: hashPassword(`${crypto.randomUUID()}-${crypto.randomUUID()}`) } });
  const response = NextResponse.json({ redirect: "/student" });
  response.cookies.set(sessionCookie.name, createSession(user.id, "student"), sessionCookie.options);
  return response;
}
