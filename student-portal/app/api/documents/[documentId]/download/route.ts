import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getDocumentAccess } from "../../../../../lib/local-repository";
import { getAuthenticatedSession } from "../../../../../lib/session";
import { isS3StorageConfigured, readStoredDocument } from "../../../../../lib/storage";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ documentId: string }> }) {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const { documentId } = await params;
  const document = await getDocumentAccess(documentId, session.userId, session.role);
  if (!document?.storageKey) return NextResponse.json({ error: "Document not found" }, { status: 404 });
  if (process.env.NODE_ENV === "production" && !isS3StorageConfigured()) return NextResponse.json({ error: "Document storage is not configured" }, { status: 503 });

  if (isS3StorageConfigured()) {
    const file = await readStoredDocument(document.storageKey);
    return file ? new NextResponse(file, { headers: { "Content-Type": document.mimeType ?? "application/octet-stream", "Content-Disposition": `inline; filename="${document.name.replace(/[^a-zA-Z0-9._-]/g, "_")}"`, "X-Content-Type-Options": "nosniff" } }) : NextResponse.json({ error: "Stored file not found" }, { status: 404 });
  }
  const storageDirectory = path.resolve(process.cwd(), "storage", "documents");
  const filePath = path.resolve(storageDirectory, document.storageKey);
  if (!filePath.startsWith(`${storageDirectory}${path.sep}`)) return NextResponse.json({ error: "Invalid document path" }, { status: 400 });
  try {
    const file = await readFile(filePath);
    return new NextResponse(file, { headers: { "Content-Type": document.mimeType ?? "application/octet-stream", "Content-Disposition": `inline; filename="${document.name.replace(/[^a-zA-Z0-9._-]/g, "_")}"`, "X-Content-Type-Options": "nosniff" } });
  } catch {
    return NextResponse.json({ error: "Stored file not found" }, { status: 404 });
  }
}
