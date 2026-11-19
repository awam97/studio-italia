import { DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { PrismaClient } from "@prisma/client";

const demoEmails = ["student@studio-italia.local", "advisor@studio-italia.local"];
const databaseUrl = process.env.SUPABASE_DATABASE_URL ?? process.env.DATABASE_URL;

if (process.env.PURGE_DEMO_DATA !== "true" || process.env.PURGE_DEMO_CONFIRM !== "STUDIO_ITALIA_PURGE") {
  console.error("Refusing to purge demo data. Set PURGE_DEMO_DATA=true and PURGE_DEMO_CONFIRM=STUDIO_ITALIA_PURGE explicitly.");
  process.exit(1);
}
if (!databaseUrl) {
  console.error("Missing SUPABASE_DATABASE_URL or DATABASE_URL.");
  process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });

async function deleteStorageObjects(documents) {
  const keys = documents.map((document) => document.storageKey).filter(Boolean);
  if (!keys.length) return;
  if (process.env.STORAGE_PROVIDER === "supabase" && process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_STORAGE_BUCKET) {
    const baseUrl = process.env.SUPABASE_URL.replace(/\/$/, "");
    for (const key of keys) {
      const response = await fetch(`${baseUrl}/storage/v1/object/${process.env.SUPABASE_STORAGE_BUCKET}/${encodeURIComponent(key)}`, { method: "DELETE", headers: { Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` } });
      if (!response.ok && response.status !== 404) throw new Error(`Supabase Storage cleanup failed for ${key}: ${response.status}`);
    }
    return;
  }
  if (process.env.STORAGE_PROVIDER === "s3" && process.env.S3_BUCKET && process.env.S3_REGION) {
    const client = new S3Client({ region: process.env.S3_REGION, endpoint: process.env.S3_ENDPOINT || undefined });
    for (const key of keys) await client.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
    return;
  }
  console.warn(`Storage cleanup skipped for ${keys.length} object(s); configure the storage provider before purging again.`);
}

async function main() {
  const users = await prisma.user.findMany({ where: { email: { in: demoEmails } }, select: { id: true, email: true, avatarStorageKey: true } });
  if (!users.length) {
    console.log("No demo users found; nothing to purge.");
    return;
  }
  const userIds = users.map((user) => user.id);
  const applications = await prisma.application.findMany({ where: { OR: [{ studentId: { in: userIds } }, { advisorId: { in: userIds } }] }, select: { id: true } });
  const applicationIds = applications.map((application) => application.id);
  const documents = applicationIds.length ? await prisma.document.findMany({ where: { applicationId: { in: applicationIds } }, select: { storageKey: true } }) : [];

  await prisma.$transaction(async (tx) => {
    await tx.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
    await tx.message.deleteMany({ where: { OR: [{ applicationId: { in: applicationIds } }, { senderId: { in: userIds } }, { recipientId: { in: userIds } }] } });
    await tx.notification.deleteMany({ where: { userId: { in: userIds } } });
    await tx.appointment.deleteMany({ where: { OR: [{ applicationId: { in: applicationIds } }, { studentId: { in: userIds } }, { advisorId: { in: userIds } }] } });
    await tx.document.deleteMany({ where: { applicationId: { in: applicationIds } } });
    await tx.payment.deleteMany({ where: { applicationId: { in: applicationIds } } });
    await tx.applicationPhase.deleteMany({ where: { applicationId: { in: applicationIds } } });
    await tx.application.deleteMany({ where: { id: { in: applicationIds } } });
    await tx.user.deleteMany({ where: { id: { in: userIds } } });
  });

  await deleteStorageObjects([...documents, ...users.map((user) => ({ storageKey: user.avatarStorageKey })).filter((object) => object.storageKey)]);
  console.log(`Purged ${users.length} demo user(s), ${applicationIds.length} application(s), and their related test data.`);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
