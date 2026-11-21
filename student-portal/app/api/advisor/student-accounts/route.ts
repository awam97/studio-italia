import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { createStudentAccount } from "../../../../lib/local-repository";
import { parseNewAccount } from "../../../../lib/account-validation";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  let body: Record<string, unknown>;
  try { body = (await request.json()) as Record<string, unknown>; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const account = parseNewAccount(body, { requirePassword: false });
  if ("error" in account) return NextResponse.json({ error: account.error }, { status: 400 });
  const temporaryPassword = randomBytes(12).toString("base64url");
  const result = await createStudentAccount({ name: account.name, email: account.email, password: temporaryPassword, assignedAdvisorId: session.userId });
  if ("error" in result) return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
  return NextResponse.json({ student: result.user, temporaryPassword }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
