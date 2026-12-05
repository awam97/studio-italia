-- Phase prices are hidden from students until the advisor shares them (Share price).
ALTER TABLE "ApplicationPhase" ADD COLUMN "priceSharedAt" TIMESTAMP(3);

-- Existing applications: a phase the student has already paid, started paying or completed
-- keeps its price visible. Every other phase stays hidden until the advisor shares it.
UPDATE "ApplicationPhase" AS phase
SET "priceSharedAt" = CURRENT_TIMESTAMP
WHERE phase."status" = 'COMPLETED'
   OR EXISTS (
     SELECT 1 FROM "Payment" AS payment
     WHERE payment."phaseId" = phase."id"
       AND payment."status" IN ('REQUIRES_PAYMENT', 'PROCESSING', 'PAID')
   );
