import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.SUPABASE_DATABASE_URL ?? process.env.DATABASE_URL;

type NotificationEmailInput = { userId?: unknown; title?: unknown; message?: unknown; relatedType?: unknown; relatedId?: unknown };

// Every notification the portal creates is also emailed to its recipient when
// the IT admin has configured SMTP, and pushed to their phones (lib/push.ts). The email is sent after the response, so a
// slow or failing mail server never blocks or breaks the request.
function queueNotificationEmails(rows: NotificationEmailInput[]) {
  const emails = rows.flatMap((row) => typeof row.userId === "string" && typeof row.title === "string" && typeof row.message === "string" ? [{ userId: row.userId, title: row.title, message: row.message, relatedType: typeof row.relatedType === "string" ? row.relatedType : undefined, relatedId: typeof row.relatedId === "string" ? row.relatedId : undefined }] : []);
  if (!emails.length) return;
  void import("./notification-email").then(({ scheduleNotificationEmails }) => scheduleNotificationEmails(emails)).catch((error) => console.error("[email] Could not queue notification emails:", error));
}

function createPrismaClient() {
  return new PrismaClient(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : undefined).$extends({
    query: {
      notification: {
        async create({ args, query }) {
          const result = await query(args);
          queueNotificationEmails([args.data as NotificationEmailInput]);
          return result;
        },
        async createMany({ args, query }) {
          const result = await query(args);
          queueNotificationEmails((Array.isArray(args.data) ? args.data : [args.data]) as NotificationEmailInput[]);
          return result;
        },
      },
    },
  });
}

type ExtendedPrismaClient = ReturnType<typeof createPrismaClient>;
const globalForPrisma = globalThis as unknown as { prisma?: ExtendedPrismaClient };
export const prisma = globalForPrisma.prisma ?? createPrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
