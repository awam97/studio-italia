import { NextResponse } from "next/server";
import { setApplicationArchived } from "../../../../../../lib/local-repository";
import { parseArchiveReason } from "../../../../../../lib/archive-reasons";
import { requireSession } from "../../../../../../lib/session";
import { isSameOrigin } from "../../../../../../lib/security";

// Archives an abandoned application ({ archived: true }) or makes it active again ({ archived: false }).
// An optional reason and note can come with it.
export async function POST(request: Request, context: { params: Promise<{ applicationId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("student");
  const { applicationId } = await context.params;
  const body = await request.json().catch(() => null) as { archived?: unknown; reason?: unknown; note?: unknown } | null;
  if (typeof body?.archived !== "boolean") return NextResponse.json({ error: "Say whether to archive or restore the application" }, { status: 400 });
  const details = body.archived ? parseArchiveReason(body, false) : {};
  if ("error" in details) return NextResponse.json({ error: details.error }, { status: 400 });
  const result = await setApplicationArchived(applicationId, { userId: session.userId, role: "student" }, body.archived, details);
  if ("error" in result) return NextResponse.json({ error: "Application not found" }, { status: 404 });
  return NextResponse.json(result);
}
