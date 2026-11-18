import { NextResponse } from "next/server";
import { reviewDocument } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";
import { isSameOrigin } from "../../../../../lib/security";

export async function PATCH(request: Request, { params }: { params: Promise<{ documentId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("advisor_admin");
  const { documentId } = await params;
  let body: { status?: "APPROVED" | "REJECTED"; advisorNote?: string };
  try { body = (await request.json()) as { status?: "APPROVED" | "REJECTED"; advisorNote?: string }; } catch { return NextResponse.json({ error: "Invalid request body" }, { status: 400 }); }
  if (body.status !== "APPROVED" && body.status !== "REJECTED") return NextResponse.json({ error: "Invalid review status" }, { status: 400 });
  if (body.advisorNote !== undefined && (typeof body.advisorNote !== "string" || body.advisorNote.length > 1000)) return NextResponse.json({ error: "Advisor note is too long" }, { status: 400 });
  const document = await reviewDocument(documentId, body.status, body.advisorNote, session.userId);
  return document ? NextResponse.json({ document }) : NextResponse.json({ error: "Document not found" }, { status: 404 });
}
