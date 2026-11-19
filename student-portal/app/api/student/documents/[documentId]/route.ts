import { unlink } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { deleteStudentDocument } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";
import { isSameOrigin } from "../../../../../lib/security";
import { deleteStoredDocument, isS3StorageConfigured } from "../../../../../lib/storage";

export async function DELETE(request: Request, context: { params: Promise<{ documentId: string }> }) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("student");
  const { documentId } = await context.params;
  const result = await deleteStudentDocument(documentId, session.userId);
  if ("error" in result) {
    const message = result.error === "APPROVED" ? "Approved documents cannot be deleted" : result.error === "NOT_UPLOADED" ? "This document has not been uploaded" : result.error === "CONFLICT" ? "The document changed. Refresh and try again" : "Document not found";
    return NextResponse.json({ error: message }, { status: result.error === "NOT_FOUND" ? 404 : 409 });
  }
  if (result.storageKey) {
    try {
      if (isS3StorageConfigured()) await deleteStoredDocument(result.storageKey);
      else if (path.basename(result.storageKey) === result.storageKey) await unlink(path.join(process.cwd(), "storage", "documents", result.storageKey));
    } catch (error) {
      console.error("Document file cleanup failed", { documentId, error });
    }
  }
  return NextResponse.json({ success: true });
}
