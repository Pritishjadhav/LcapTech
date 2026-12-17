-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "SalaryType" AS ENUM ('HOURLY', 'FIXED_ANNUAL');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable
ALTER TABLE "salary_rates"
  ADD COLUMN IF NOT EXISTS "salary_type" "SalaryType" NOT NULL DEFAULT 'HOURLY',
  ADD COLUMN IF NOT EXISTS "annual_salary" DECIMAL(14,2),
  ADD COLUMN IF NOT EXISTS "monthly_salary" DECIMAL(14,2);
