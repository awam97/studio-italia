CREATE TABLE "StandardPhase" (
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "priceCents" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StandardPhase_pkey" PRIMARY KEY ("order")
);

INSERT INTO "StandardPhase" ("order", "name", "priceCents") VALUES
    (1, 'Profile and eligibility', 0),
    (2, 'University selection', 0),
    (3, 'Document preparation', 0),
    (4, 'Visa application', 0);

-- Unpaid, unfinished phases now wait for a shared price. Existing payment amounts remain intact.
UPDATE "ApplicationPhase" AS phase
SET "priceCents" = 0
WHERE phase."status" <> 'COMPLETED'
  AND NOT EXISTS (
    SELECT 1 FROM "Payment" AS payment
    WHERE payment."phaseId" = phase."id"
      AND payment."status" NOT IN ('FAILED', 'REFUNDED')
  );
