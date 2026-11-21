-- Add the IT administrator role without changing existing users or data.
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'IT_ADMIN';

-- Provision the initial IT administrator for the portal.
-- The stored hash corresponds to the development credential: student123.
INSERT INTO "User" ("id", "name", "email", "passwordHash", "role", "createdAt", "updatedAt")
VALUES ('it-admin-001', 'Studio Italia IT Admin', 'itadmin@studio-italia.local', '04c9a90bf73127ce5795265293994343:5fd0809fce4baace678c4ec73b38170bca38d79cc23df4769a74b9031241050a9a7bbbd27928df1122818c93e3fb1f3c64bde051aaa18c0ee4db2d0c9ccd873a', 'IT_ADMIN', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("email") DO UPDATE SET "name" = EXCLUDED."name", "passwordHash" = EXCLUDED."passwordHash", "role" = 'IT_ADMIN', "updatedAt" = CURRENT_TIMESTAMP;
