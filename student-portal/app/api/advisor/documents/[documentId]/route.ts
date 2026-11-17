import { NextResponse } from "next/server";
import { reviewDocument } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";

export async function PATCH(request: Request, { params }: { params: Promise<{ documentId: string }> }) {
  await requireSession("advisor_admin");
  const { documentId } = await params;
  const body = (await request.json()) as { status?: "APPROVED" | "REJECTED"; advisorNote?: string };
  if (body.status !== "APPROVED" && body.status !== "REJECTED") return NextResponse.json({ error: "Invalid review status" }, { status: 400 });
  const document = await reviewDocument(documentId, body.status, body.advisorNote);
  return document ? NextResponse.json({ document }) : NextResponse.json({ error: "Document not found" }, { status: 404 });
}
