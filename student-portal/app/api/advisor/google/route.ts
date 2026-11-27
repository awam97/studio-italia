import { NextResponse } from "next/server";
import { deleteGoogleConnection } from "../../../../lib/google-calendar";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";

// Disconnects the advisor's Google account and revokes the portal's access.
// Calls that already have a Meet link keep it.
export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  await deleteGoogleConnection(session.userId);
  return NextResponse.json({ disconnected: true });
}
