import { NextResponse } from "next/server";
import { getAdvisorConversations, getAdminConversations, getStudentMessages, sendApplicationMessage } from "../../../lib/local-repository";
import { requireSession } from "../../../lib/session";
import { isSameOrigin } from "../../../lib/security";

export async function GET(request: Request) {
  const session = await requireSession();
  const applicationId = new URL(request.url).searchParams.get("applicationId") ?? undefined;
  if (session.role === "student") return NextResponse.json({ messages: await getStudentMessages(session.userId, applicationId) });
  if (session.role === "it_admin") return NextResponse.json({ conversations: await getAdminConversations() });
  return NextResponse.json({ conversations: await getAdvisorConversations(session.userId) });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession();
  let body: { body?: string; applicationId?: string };
  try { body = (await request.json()) as { body?: string; applicationId?: string }; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (typeof body.body !== "string" || body.body.trim().length < 1 || body.body.trim().length > 2000) return NextResponse.json({ error: "Message must contain between 1 and 2000 characters" }, { status: 400 });
  if (body.applicationId !== undefined && (typeof body.applicationId !== "string" || body.applicationId.length > 100)) return NextResponse.json({ error: "Invalid application" }, { status: 400 });
  try {
    const message = await sendApplicationMessage({ senderId: session.userId, role: session.role, applicationId: body.applicationId, body: body.body.trim() });
    return message ? NextResponse.json({ message }, { status: 201 }) : NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  } catch (error) {
    console.error("Message send failed", error);
    return NextResponse.json({ error: "Message service is temporarily unavailable. Please try again." }, { status: 503 });
  }
}
