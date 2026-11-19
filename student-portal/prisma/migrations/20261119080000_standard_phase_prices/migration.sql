CREATE TABLE "StandardPhasePrice" (
    "order" INTEGER NOT NULL,
    "priceCents" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StandardPhasePrice_pkey" PRIMARY KEY ("order")
);

INSERT INTO "StandardPhasePrice" ("order", "priceCents", "updatedAt") VALUES
    (1, 0, CURRENT_TIMESTAMP),
    (2, 0, CURRENT_TIMESTAMP),
    (3, 0, CURRENT_TIMESTAMP),
    (4, 0, CURRENT_TIMESTAMP);
