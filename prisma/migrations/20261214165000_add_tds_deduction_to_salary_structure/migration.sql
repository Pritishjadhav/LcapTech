-- AlterTable
ALTER TABLE "salary_structures" ADD COLUMN IF NOT EXISTS "tds_deduction" DECIMAL(12,2) NOT NULL DEFAULT 0;
