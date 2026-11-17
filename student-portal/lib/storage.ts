import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

function getStorageProvider() { return process.env.STORAGE_PROVIDER ?? "local"; }
function getS3() {
  if (getStorageProvider() !== "s3" || !process.env.S3_BUCKET || !process.env.S3_REGION) return null;
  return { client: new S3Client({ region: process.env.S3_REGION, endpoint: process.env.S3_ENDPOINT || undefined }), bucket: process.env.S3_BUCKET };
}
export async function uploadStoredDocument(key: string, body: Buffer, contentType: string) {
  const s3 = getS3();
  if (!s3) return false;
  await s3.client.send(new PutObjectCommand({ Bucket: s3.bucket, Key: key, Body: body, ContentType: contentType, ServerSideEncryption: "AES256" }));
  return true;
}
export async function readStoredDocument(key: string) {
  const s3 = getS3();
  if (!s3) return null;
  const response = await s3.client.send(new GetObjectCommand({ Bucket: s3.bucket, Key: key }));
  return response.Body ? Buffer.from(await response.Body.transformToByteArray()) : null;
}
export function isS3StorageConfigured() { return Boolean(getS3()); }
