CREATE TABLE "MessageRead" (
  "messageId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "readAt" TIMESTAMP(3),
  CONSTRAINT "MessageRead_pkey" PRIMARY KEY ("messageId", "userId"),
  CONSTRAINT "MessageRead_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MessageRead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "MessageRead_userId_readAt_idx" ON "MessageRead"("userId", "readAt");
INSERT INTO "MessageRead" ("messageId", "userId", "readAt")
SELECT "id", "recipientId", "readAt" FROM "Message";
