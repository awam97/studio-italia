import { NextResponse } from "next/server";
import { getLocalUser, updateUserProfile } from "../../../lib/local-repository";
import { requireSession, sessionCookie } from "../../../lib/session";
import { deleteStudentAccount } from "../../../lib/account-deletion";
import { getClientKey, isLoginRateLimited, isSameOrigin } from "../../../lib/security";

function optionalText(value: unknown, maximum: number) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= maximum ? trimmed : undefined;
}

function validDateOfBirth(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00.000Z`);
  const now = new Date();
  const earliest = new Date("1900-01-01T00:00:00.000Z");
  return Number.isNaN(date.getTime()) || date < earliest || date > now ? undefined : value;
}

function validPhone(value: unknown) {
  const phone = optionalText(value, 30);
  return phone === null || (phone !== undefined && /^[+0-9() .-]{7,30}$/.test(phone)) ? phone : undefined;
}

export async function GET() {
  const session = await requireSession();
  const user = await getLocalUser(session.userId);
  if (!user) return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: session.role, dateOfBirth: user.dateOfBirth ?? "", city: user.city ?? "", phone: user.phone ?? "", hasPhoto: Boolean(user.avatarStorageKey) } }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession();
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }

  const name = optionalText(body.name, 120);
  const dateOfBirth = validDateOfBirth(body.dateOfBirth);
  const city = optionalText(body.city, 120);
  const phone = validPhone(body.phone);
  if (!name || name.length < 2) return NextResponse.json({ error: "Name must contain between 2 and 120 characters" }, { status: 400 });
  if (dateOfBirth === undefined) return NextResponse.json({ error: "Enter a valid date of birth between 1900 and today" }, { status: 400 });
  if (city === undefined) return NextResponse.json({ error: "City must be 120 characters or fewer" }, { status: 400 });
  if (phone === undefined) return NextResponse.json({ error: "Enter a valid phone number" }, { status: 400 });

  const passwordValues = [body.currentPassword, body.newPassword, body.confirmPassword];
  const changingPassword = passwordValues.some((value) => typeof value === "string" && value.length > 0);
  if (changingPassword && isLoginRateLimited(getClientKey(request))) return NextResponse.json({ error: "Too many password attempts. Try again later." }, { status: 429 });
  let currentPassword: string | undefined;
  let newPassword: string | undefined;
  if (changingPassword) {
    if (!passwordValues.every((value) => typeof value === "string" && value.length > 0)) return NextResponse.json({ error: "Complete all password fields to change your password" }, { status: 400 });
    currentPassword = body.currentPassword as string;
    newPassword = body.newPassword as string;
    const confirmPassword = body.confirmPassword as string;
    if (newPassword.length < 12 || newPassword.length > 200) return NextResponse.json({ error: "New password must contain between 12 and 200 characters" }, { status: 400 });
    if (newPassword !== confirmPassword) return NextResponse.json({ error: "New password and confirmation do not match" }, { status: 400 });
  }

  const result = await updateUserProfile(session.userId, { name, dateOfBirth, city, phone, currentPassword, newPassword });
  if ("error" in result) {
    if (result.error === "INVALID_CURRENT_PASSWORD") return NextResponse.json({ error: "Current password is incorrect" }, { status: 401 });
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }
  return NextResponse.json({ user: result.user });
}

// A student deletes their own account, from the app (Account > Delete account) or from /delete-account.
export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession();
  if (session.role !== "student") return NextResponse.json({ error: "Staff accounts are removed by the IT administrator." }, { status: 403 });
  const result = await deleteStudentAccount(session.userId);
  if ("error" in result) return NextResponse.json({ error: result.error === "NOT_FOUND" ? "Profile not found" : "Staff accounts are removed by the IT administrator." }, { status: result.error === "NOT_FOUND" ? 404 : 403 });
  const response = NextResponse.json({ deleted: true });
  response.cookies.set(sessionCookie.name, "", { ...sessionCookie.options, maxAge: 0 });
  return response;
}
