import { NextResponse } from "next/server";
import { markNotificationRead } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";

export async function PATCH(_request: Request, { params }: { params: Promise<{ notificationId: string }> }) {
  if (!isSameOrigin(_request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession();
  const { notificationId } = await params;
  const notification = await markNotificationRead(session.userId, notificationId);
  return notification ? NextResponse.json({ notification }) : NextResponse.json({ error: "Notification not found" }, { status: 404 });
}
