-- Students and advisors can archive an application they abandon.
ALTER TABLE "Application" ADD COLUMN "archivedAt" TIMESTAMP(3);
