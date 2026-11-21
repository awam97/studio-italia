CREATE TABLE "AdvisorPhase" (
  "id" TEXT NOT NULL,
  "advisorId" TEXT NOT NULL,
  "order" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "priceCents" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AdvisorPhase_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AdvisorPhase_advisorId_fkey" FOREIGN KEY ("advisorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AdvisorPhase_advisorId_order_key" ON "AdvisorPhase"("advisorId", "order");
CREATE INDEX "AdvisorPhase_advisorId_isActive_idx" ON "AdvisorPhase"("advisorId", "isActive");
INSERT INTO "AdvisorPhase" ("id", "advisorId", "order", "name", "priceCents", "createdAt", "updatedAt")
SELECT md5(u."id" || ':' || s."order"), u."id", s."order", s."name", s."priceCents", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "User" u CROSS JOIN "StandardPhase" s WHERE u."role" = 'ADVISOR_ADMIN';
