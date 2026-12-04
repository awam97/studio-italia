-- Why an application was archived (a code from lib/archive-reasons.ts) and the advisor's note.
ALTER TABLE "Application" ADD COLUMN "archiveReason" TEXT;
ALTER TABLE "Application" ADD COLUMN "archiveNote" TEXT;
