ALTER TABLE "Notification" ADD COLUMN "relatedType" TEXT;
ALTER TABLE "Notification" ADD COLUMN "relatedId" TEXT;
CREATE INDEX "Notification_userId_relatedType_relatedId_idx" ON "Notification"("userId", "relatedType", "relatedId");
