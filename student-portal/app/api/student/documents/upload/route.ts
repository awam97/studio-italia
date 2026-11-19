import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { addDocument, fulfilRequestedDocument, getRequestedDocument, getStudentApplication, getStudentOverview } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";
import { isSameOrigin } from "../../../../../lib/security";
import { deleteStoredDocument, isS3StorageConfigured, uploadStoredDocument } from "../../../../../lib/storage";

const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);

function positiveLimit(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

const maxBytes = positiveLimit(process.env.DOCUMENT_MAX_BYTES, 5 * 1024 * 1024);
const quotaBytes = positiveLimit(process.env.DOCUMENT_QUOTA_BYTES, 50 * 1024 * 1024);

function matchesFileSignature(type: string, bytes: Buffer) {
  if (type === "application/pdf") return bytes.subarray(0, 5).toString("ascii") === "%PDF-";
  if (type === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return false;
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession("student");
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: "Invalid multipart form" }, { status: 400 }); }
  const file = form.get("file");
  const applicationIdValue = form.get("applicationId");
  const requestedApplicationId = typeof applicationIdValue === "string" && applicationIdValue.length <= 120 ? applicationIdValue : undefined;
  if (!(file instanceof File)) return NextResponse.json({ error: "A file is required" }, { status: 400 });
  if (!allowedTypes.has(file.type)) return NextResponse.json({ error: "Only PDF, JPG, and PNG files are allowed" }, { status: 415 });
  if (file.size > maxBytes) return NextResponse.json({ error: `The file must be smaller than ${Math.floor(maxBytes / (1024 * 1024))} MB` }, { status: 413 });
  if (file.name.length > 160) return NextResponse.json({ error: "The file name is too long" }, { status: 400 });

  const application = await getStudentApplication(session.userId, requestedApplicationId);
  if (!application) return NextResponse.json({ error: "Application not found" }, { status: 404 });
  const overview = await getStudentOverview(session.userId, application.id);
  const usedBytes = overview?.documents.reduce((total, document) => total + (document.sizeBytes ?? 0), 0) ?? 0;
  if (usedBytes + file.size > quotaBytes) return NextResponse.json({ error: "Your document storage quota has been reached" }, { status: 413 });
  const applicationId = application.id;
  const documentIdValue = form.get("documentId");
  const requestedDocument = typeof documentIdValue === "string" && documentIdValue ? await getRequestedDocument(documentIdValue.slice(0, 120), session.userId, applicationId) : null;
  if (typeof documentIdValue === "string" && documentIdValue && !requestedDocument) return NextResponse.json({ error: "This document request was not found or is already uploaded" }, { status: 404 });
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "document";
  const storageKey = `${randomUUID()}-${safeName}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!matchesFileSignature(file.type, bytes)) return NextResponse.json({ error: "The file content does not match its declared type" }, { status: 415 });
  if (process.env.NODE_ENV === "production" && !isS3StorageConfigured()) return NextResponse.json({ error: "Document storage is not configured" }, { status: 503 });
  const storageDirectory = path.join(process.cwd(), "storage", "documents");
  if (isS3StorageConfigured()) await uploadStoredDocument(storageKey, bytes, file.type);
  else { await mkdir(storageDirectory, { recursive: true }); await writeFile(path.join(storageDirectory, storageKey), bytes); }

  try {
    if (requestedDocument) {
      const fulfilled = await fulfilRequestedDocument(requestedDocument.id, session.userId, { storageKey, mimeType: file.type, sizeBytes: file.size });
      if (!fulfilled) throw new Error("Document request was already fulfilled");
    } else {
      await addDocument({ id: `document-${randomUUID()}`, applicationId, uploadedById: session.userId, name: file.name, storageKey, mimeType: file.type, sizeBytes: file.size, status: "PENDING_REVIEW" });
    }
  } catch (error) {
    try {
      if (isS3StorageConfigured()) await deleteStoredDocument(storageKey);
      else await unlink(path.join(storageDirectory, storageKey));
    } catch {
      // Preserve the original database error; cleanup can be reconciled by operations tooling.
    }
    throw error;
  }
  return NextResponse.json({ success: true, status: "PENDING_REVIEW", name: requestedDocument?.name ?? file.name }, { status: 201 });
}
