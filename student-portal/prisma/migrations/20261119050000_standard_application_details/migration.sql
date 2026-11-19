CREATE TYPE "StudyType" AS ENUM ('COURSE', 'BACHELOR', 'MASTER', 'PHD');

ALTER TABLE "Application"
  ADD COLUMN "country" TEXT,
  ADD COLUMN "university" TEXT,
  ADD COLUMN "applicationDate" DATE,
  ADD COLUMN "studyType" "StudyType";

UPDATE "ApplicationPhase"
SET "name" = CASE "order"
  WHEN 1 THEN 'Profile and eligibility'
  WHEN 2 THEN 'University selection'
  WHEN 3 THEN 'Document preparation'
  WHEN 4 THEN 'Visa application'
  ELSE "name"
END
WHERE "order" BETWEEN 1 AND 4;

WITH current_phase AS (
  SELECT "applicationId", MAX("order") AS "currentOrder"
  FROM "ApplicationPhase"
  WHERE "status" = 'CURRENT'
  GROUP BY "applicationId"
)
UPDATE "ApplicationPhase" phase
SET "status" = CASE
  WHEN phase."order" < current_phase."currentOrder" THEN 'COMPLETED'::"PhaseStatus"
  WHEN phase."order" = current_phase."currentOrder" THEN 'CURRENT'::"PhaseStatus"
  ELSE 'LOCKED'::"PhaseStatus"
END
FROM current_phase
WHERE phase."applicationId" = current_phase."applicationId";

WITH standard_phases("order", "name") AS (
  VALUES
    (1, 'Profile and eligibility'),
    (2, 'University selection'),
    (3, 'Document preparation'),
    (4, 'Visa application')
)
INSERT INTO "ApplicationPhase" ("id", "applicationId", "name", "order", "status", "priceCents")
SELECT 'phase-standard-' || md5(application.id || '-' || standard_phases."order"::text), application.id, standard_phases."name", standard_phases."order", 'LOCKED'::"PhaseStatus", 0
FROM "Application" application
CROSS JOIN standard_phases
WHERE NOT EXISTS (
  SELECT 1
  FROM "ApplicationPhase" existing
  WHERE existing."applicationId" = application.id
    AND existing."order" = standard_phases."order"
);

WITH current_phase AS (
  SELECT "applicationId", MAX("order") AS "currentOrder"
  FROM "ApplicationPhase"
  WHERE "status" = 'CURRENT'
  GROUP BY "applicationId"
)
UPDATE "ApplicationPhase" phase
SET "status" = CASE
  WHEN phase."order" < current_phase."currentOrder" THEN 'COMPLETED'::"PhaseStatus"
  WHEN phase."order" = current_phase."currentOrder" THEN 'CURRENT'::"PhaseStatus"
  ELSE 'LOCKED'::"PhaseStatus"
END
FROM current_phase
WHERE phase."applicationId" = current_phase."applicationId";

WITH first_open_phase AS (
  SELECT DISTINCT ON ("applicationId") "applicationId", "id", "order"
  FROM "ApplicationPhase"
  WHERE "status" <> 'COMPLETED'
  ORDER BY "applicationId", "order"
)
UPDATE "ApplicationPhase" phase
SET "status" = CASE
  WHEN phase."order" < first_open_phase."order" THEN 'COMPLETED'::"PhaseStatus"
  WHEN phase."order" = first_open_phase."order" THEN 'CURRENT'::"PhaseStatus"
  ELSE 'LOCKED'::"PhaseStatus"
END
FROM first_open_phase
WHERE phase."applicationId" = first_open_phase."applicationId"
  AND NOT EXISTS (
    SELECT 1
    FROM "ApplicationPhase" current_phase
    WHERE current_phase."applicationId" = phase."applicationId"
      AND current_phase."status" = 'CURRENT'
  );

CREATE INDEX "ApplicationPhase_applicationId_status_idx" ON "ApplicationPhase"("applicationId", "status");
CREATE UNIQUE INDEX "ApplicationPhase_one_current_per_application_idx" ON "ApplicationPhase"("applicationId") WHERE "status" = 'CURRENT';
