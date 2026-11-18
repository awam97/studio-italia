import { NextResponse } from "next/server";
import { markMessageRead } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";

export async function PATCH(request: Request, { params }: { params: Promise<{ messageId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession();
  const { messageId } = await params;
  const message = await markMessageRead(messageId, session.userId);
  return message ? NextResponse.json({ message }) : NextResponse.json({ error: "Message not found" }, { status: 404 });
}
