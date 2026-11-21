import { NextResponse } from "next/server";
import { getAdvisorPhaseTemplates, updateAdvisorPhaseTemplates } from "../../../../lib/local-repository";
import { requireSession } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";

export async function GET() { const session = await requireSession("advisor_admin"); return NextResponse.json({ phases: await getAdvisorPhaseTemplates(session.userId) }); }
export async function PUT(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const body = await request.json().catch(() => null) as { phases?: Array<{ id?: string; order: number; name: string; priceCents: number; isActive: boolean }> } | null;
  if (!body?.phases || !Array.isArray(body.phases)) return NextResponse.json({ error: "Invalid phase template" }, { status: 400 });
  const result = await updateAdvisorPhaseTemplates(session.userId, body.phases);
  return "error" in result ? NextResponse.json({ error: result.error }, { status: 400 }) : NextResponse.json(result);
}
