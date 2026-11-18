import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { addDocument, getStudentApplication, getStudentOverview } from "../../../../../lib/local-repository";
import { requireSession } from "../../../../../lib/session";
import { isS3StorageConfigured, uploadStoredDocument } from "../../../../../lib/storage";

const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);
const maxBytes = Number(process.env.DOCUMENT_MAX_BYTES ?? 5 * 1024 * 1024);
const quotaBytes = Number(process.env.DOCUMENT_QUOTA_BYTES ?? 50 * 1024 * 1024);

export async function POST(request: Request) {
  const session = await requireSession("student");
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "A file is required" }, { status: 400 });
  if (!allowedTypes.has(file.type)) return NextResponse.json({ error: "Only PDF, JPG, and PNG files are allowed" }, { status: 415 });
  if (file.size > maxBytes) return NextResponse.json({ error: "The file must be smaller than 10 MB" }, { status: 413 });

  const application = await getStudentApplication(session.userId);
  if (!application) return NextResponse.json({ error: "Application not found" }, { status: 404 });
  const overview = await getStudentOverview(session.userId);
  const usedBytes = overview?.documents.reduce((total, document) => total + (document.sizeBytes ?? 0), 0) ?? 0;
  if (usedBytes + file.size > quotaBytes) return NextResponse.json({ error: "Your document storage quota has been reached" }, { status: 413 });
  const applicationId = application.id;
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storageKey = `${randomUUID()}-${safeName}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  if (process.env.NODE_ENV === "production" && !isS3StorageConfigured()) return NextResponse.json({ error: "Document storage is not configured" }, { status: 503 });
  const storageDirectory = path.join(process.cwd(), "storage", "documents");
  if (isS3StorageConfigured()) await uploadStoredDocument(storageKey, bytes, file.type);
  else { await mkdir(storageDirectory, { recursive: true }); await writeFile(path.join(storageDirectory, storageKey), bytes); }

  await addDocument({ id: `document-${randomUUID()}`, applicationId, uploadedById: session.userId, name: file.name, storageKey, mimeType: file.type, sizeBytes: file.size, status: "PENDING_REVIEW" });
  return NextResponse.json({ success: true, status: "PENDING_REVIEW", name: file.name }, { status: 201 });
}
