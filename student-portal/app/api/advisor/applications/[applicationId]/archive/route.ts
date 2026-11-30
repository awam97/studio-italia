import { NextResponse } from "next/server";
import { setApplicationArchived } from "../../../../../../lib/local-repository";
import { requireSession } from "../../../../../../lib/session";
import { isSameOrigin } from "../../../../../../lib/security";

// Archives an abandoned application ({ archived: true }) or makes it active again ({ archived: false }).
export async function POST(request: Request, context: { params: Promise<{ applicationId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { applicationId } = await context.params;
  const body = await request.json().catch(() => null) as { archived?: unknown } | null;
  if (typeof body?.archived !== "boolean") return NextResponse.json({ error: "Say whether to archive or restore the application" }, { status: 400 });
  const result = await setApplicationArchived(applicationId, { userId: session.userId, role: "advisor_admin" }, body.archived);
  if ("error" in result) return NextResponse.json({ error: "Application not found" }, { status: 404 });
  return NextResponse.json(result);
}
