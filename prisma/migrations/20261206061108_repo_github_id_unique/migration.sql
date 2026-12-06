/*
  Warnings:

  - A unique constraint covering the columns `[installationId,githubRepoId]` on the table `repositories` will be added. If there are existing duplicate values, this will fail.
  - Made the column `githubRepoId` on table `repositories` required. This step will fail if there are existing NULL values in that column.

*/
-- DropIndex
DROP INDEX "repositories_installationId_owner_name_key";

-- AlterTable
ALTER TABLE "repositories" ALTER COLUMN "githubRepoId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "agent_runs_issueId_idx" ON "agent_runs"("issueId");

-- CreateIndex
CREATE UNIQUE INDEX "repositories_installationId_githubRepoId_key" ON "repositories"("installationId", "githubRepoId");
