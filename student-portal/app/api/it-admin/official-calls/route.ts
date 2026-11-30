import { NextResponse } from "next/server";
import { getOfficialSource, getOfficialSourceStatus, refreshOfficialCalls } from "../../../../lib/official-calls";
import { isSameOrigin } from "../../../../lib/security";
import { requireSession } from "../../../../lib/session";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET() {
  await requireSession("it_admin");
  return NextResponse.json({ sources: await getOfficialSourceStatus() }, { headers: { "Cache-Control": "no-store" } });
}

/** Re-reads one official page now, even if it has not changed. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  await requireSession("it_admin");
  let body: { id?: unknown };
  try { body = (await request.json()) as { id?: unknown }; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  const id = typeof body.id === "string" ? body.id : "";
  if (!getOfficialSource(id)) return NextResponse.json({ error: "Unknown source" }, { status: 404 });
  const result = await refreshOfficialCalls({ ids: [id], force: true, budgetMs: 280_000 });
  return NextResponse.json(result.results[0] ?? { id, outcome: "error", detail: "Not run" }, { headers: { "Cache-Control": "no-store" } });
}
