-- CreateTable
CREATE TABLE "OfficialCallSource" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "error" TEXT,
    "contentHash" TEXT,
    "checkedAt" TIMESTAMP(3),
    "changedAt" TIMESTAMP(3),
    "data" JSONB,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfficialCallSource_pkey" PRIMARY KEY ("id")
);
