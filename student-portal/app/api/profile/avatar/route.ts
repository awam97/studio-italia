import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { canViewUserAvatar, getUserAvatar, updateUserAvatar } from "../../../../lib/local-repository";
import { getAuthenticatedSession, requireSession } from "../../../../lib/session";
import { isSameOrigin } from "../../../../lib/security";
import { deleteStoredObject, isS3StorageConfigured, readStoredObject, uploadStoredObject } from "../../../../lib/storage";

export const runtime = "nodejs";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxBytes = 2 * 1024 * 1024;
const storageDirectory = path.resolve(process.cwd(), "storage", "avatars");
const photoNotFound = () => NextResponse.json({ error: "Profile photo not found" }, { status: 404, headers: { "Cache-Control": "private, no-store" } });

function matchesFileSignature(type: string, bytes: Buffer) {
  if (type === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (type === "image/webp") return bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
  return false;
}

function localPathFor(key: string) {
  if (path.basename(key) !== key) return null;
  const filePath = path.resolve(storageDirectory, key);
  return filePath.startsWith(`${storageDirectory}${path.sep}`) ? filePath : null;
}

function extensionFor(type: string) {
  return type === "image/jpeg" ? "jpg" : type === "image/png" ? "png" : "webp";
}

export async function GET(request: Request) {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const ownerId = new URL(request.url).searchParams.get("userId") ?? session.userId;
  if (!ownerId || ownerId.length > 120 || !await canViewUserAvatar(session.userId, session.role, ownerId)) return photoNotFound();
  const avatar = await getUserAvatar(ownerId);
  if (!avatar) return photoNotFound();

  const file = isS3StorageConfigured() ? await readStoredObject(avatar.storageKey) : await (async () => {
    const filePath = localPathFor(avatar.storageKey);
    if (!filePath) return null;
    try { return await readFile(/*turbopackIgnore: true*/ filePath); } catch { return null; }
  })();
  if (!file) return photoNotFound();
  return new NextResponse(new Uint8Array(file), { headers: { "Content-Type": avatar.mimeType, "Content-Disposition": "inline", "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" } });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  const session = await requireSession();
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: "Invalid multipart form" }, { status: 400 }); }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "A profile photo is required" }, { status: 400 });
  if (!allowedTypes.has(file.type)) return NextResponse.json({ error: "Only JPG, PNG, and WebP images are allowed" }, { status: 415 });
  if (file.size > maxBytes) return NextResponse.json({ error: "The profile photo must be smaller than 2 MB" }, { status: 413 });
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!matchesFileSignature(file.type, bytes)) return NextResponse.json({ error: "The image content does not match its declared type" }, { status: 415 });
  if (process.env.NODE_ENV === "production" && !isS3StorageConfigured()) return NextResponse.json({ error: "Profile photo storage is not configured" }, { status: 503 });

  const storageKey = `profile-${session.userId}-${randomUUID()}.${extensionFor(file.type)}`;
  const oldAvatar = await getUserAvatar(session.userId);
  let storedExternally = false;
  try {
    storedExternally = isS3StorageConfigured();
    if (storedExternally) await uploadStoredObject(storageKey, bytes, file.type);
    else {
      await mkdir(storageDirectory, { recursive: true });
      await writeFile(path.join(storageDirectory, storageKey), bytes);
    }
    await updateUserAvatar(session.userId, storageKey, file.type);
  } catch (error) {
    try {
      if (storedExternally) await deleteStoredObject(storageKey);
      else await unlink(path.join(storageDirectory, storageKey));
    } catch {
      // Keep the original error; an operations cleanup can remove an orphaned object.
    }
    throw error;
  }

  if (oldAvatar && oldAvatar.storageKey !== storageKey) {
    try {
      if (storedExternally) await deleteStoredObject(oldAvatar.storageKey);
      else {
        const oldPath = localPathFor(oldAvatar.storageKey);
        if (oldPath) await unlink(oldPath);
      }
    } catch {
      // The new avatar is already active; an orphaned previous object is safe to reconcile later.
    }
  }
  return NextResponse.json({ success: true, mimeType: file.type }, { status: 201 });
}
