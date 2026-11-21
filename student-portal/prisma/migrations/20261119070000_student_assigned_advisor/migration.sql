ALTER TABLE "User" ADD COLUMN "assignedAdvisorId" TEXT;
CREATE INDEX "User_assignedAdvisorId_idx" ON "User"("assignedAdvisorId");
ALTER TABLE "User" ADD CONSTRAINT "User_assignedAdvisorId_fkey" FOREIGN KEY ("assignedAdvisorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
