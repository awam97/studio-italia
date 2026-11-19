import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

function getStorageProvider() { return process.env.STORAGE_PROVIDER ?? "local"; }
function getS3() {
  if (getStorageProvider() !== "s3" || !process.env.S3_BUCKET || !process.env.S3_REGION) return null;
  return { client: new S3Client({ region: process.env.S3_REGION, endpoint: process.env.S3_ENDPOINT || undefined }), bucket: process.env.S3_BUCKET };
}
export async function uploadStoredObject(key: string, body: Buffer, contentType: string) {
  const supabase = getSupabaseStorage();
  if (supabase) {
    const response = await fetch(`${supabase.url}/storage/v1/object/${supabase.bucket}/${encodeURIComponent(key)}`, { method: "POST", headers: { Authorization: `Bearer ${supabase.serviceKey}`, "Content-Type": contentType, "x-upsert": "false" }, body: new Uint8Array(body) });
    if (!response.ok) throw new Error(`Supabase Storage upload failed: ${response.status}`);
    return true;
  }
  const s3 = getS3();
  if (!s3) return false;
  await s3.client.send(new PutObjectCommand({ Bucket: s3.bucket, Key: key, Body: body, ContentType: contentType, ServerSideEncryption: "AES256" }));
  return true;
}

export async function deleteStoredObject(key: string) {
  const supabase = getSupabaseStorage();
  if (supabase) {
    const response = await fetch(`${supabase.url}/storage/v1/object/${supabase.bucket}/${encodeURIComponent(key)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${supabase.serviceKey}` },
    });
    if (!response.ok && response.status !== 404) throw new Error(`Supabase Storage delete failed: ${response.status}`);
    return true;
  }
  const s3 = getS3();
  if (!s3) return false;
  await s3.client.send(new DeleteObjectCommand({ Bucket: s3.bucket, Key: key }));
  return true;
}

export async function readStoredObject(key: string) {
  const supabase = getSupabaseStorage();
  if (supabase) {
    const response = await fetch(`${supabase.url}/storage/v1/object/${supabase.bucket}/${encodeURIComponent(key)}`, { headers: { Authorization: `Bearer ${supabase.serviceKey}` }, cache: "no-store" });
    return response.ok ? Buffer.from(await response.arrayBuffer()) : null;
  }
  const s3 = getS3();
  if (!s3) return null;
  const response = await s3.client.send(new GetObjectCommand({ Bucket: s3.bucket, Key: key }));
  return response.Body ? Buffer.from(await response.Body.transformToByteArray()) : null;
}
function getSupabaseStorage() {
  if (getStorageProvider() !== "supabase" || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.SUPABASE_STORAGE_BUCKET) return null;
  return { url: process.env.SUPABASE_URL.replace(/\/$/, ""), serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY, bucket: process.env.SUPABASE_STORAGE_BUCKET };
}
export function isS3StorageConfigured() { return Boolean(getS3() || getSupabaseStorage()); }

export async function uploadStoredDocument(key: string, body: Buffer, contentType: string) { return uploadStoredObject(key, body, contentType); }
export async function deleteStoredDocument(key: string) { return deleteStoredObject(key); }
export async function readStoredDocument(key: string) { return readStoredObject(key); }
