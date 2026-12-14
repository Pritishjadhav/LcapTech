-- AlterTable
ALTER TABLE "employee_profiles" ADD COLUMN IF NOT EXISTS "encrypted_esic_number" TEXT;
ALTER TABLE "employee_profiles" ADD COLUMN IF NOT EXISTS "esic_not_applicable" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "employee_profiles" ADD COLUMN IF NOT EXISTS "employment_type" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "salary_structures" (
    "id" TEXT NOT NULL,
    "employee_id" TEXT NOT NULL,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "wages_per_day" DECIMAL(12,2),
    "basic_plus_da" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "basic_plus_da_type" TEXT NOT NULL DEFAULT 'FIXED',
    "hra" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "hra_type" TEXT NOT NULL DEFAULT 'FIXED',
    "washing_allowance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "washing_allowance_type" TEXT NOT NULL DEFAULT 'FIXED',
    "separate_da" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "separate_da_type" TEXT NOT NULL DEFAULT 'FIXED',
    "da_included_in_basic" BOOLEAN NOT NULL DEFAULT true,
    "overtime_rate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "misc_allowance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "other_earnings" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "pf_contribution" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "pf_type" TEXT NOT NULL DEFAULT 'FIXED',
    "professional_tax" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "esic_contribution" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "esic_type" TEXT NOT NULL DEFAULT 'FIXED',
    "mlwf_contribution" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "insurance_deduction" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "salary_advance_balance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "salary_advance_recovery" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "late_cutting" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "other_deductions" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salary_structures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "salary_slips" (
    "id" TEXT NOT NULL,
    "slip_number" TEXT NOT NULL,
    "verification_token" TEXT NOT NULL,
    "employee_id" TEXT NOT NULL,
    "payroll_id" TEXT,
    "payment_id" TEXT,
    "salary_month" INTEGER NOT NULL,
    "salary_year" INTEGER NOT NULL,
    "period_start" DATE NOT NULL,
    "period_end" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'FINALIZED',
    "approved_hours" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "overtime_hours" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "gross_earnings" DECIMAL(12,2) NOT NULL,
    "late_cutting" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "adjusted_earnings" DECIMAL(12,2) NOT NULL,
    "total_deductions" DECIMAL(12,2) NOT NULL,
    "net_payable_salary" DECIMAL(12,2) NOT NULL,
    "amount_paid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "outstanding_balance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "payment_status" TEXT NOT NULL DEFAULT 'UNPAID',
    "slip_snapshot" JSONB NOT NULL,
    "finalized_by" TEXT,
    "finalized_at" TIMESTAMP(3),
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salary_slips_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "salary_structures_employee_id_effective_from_effective_to_idx" ON "salary_structures"("employee_id", "effective_from", "effective_to");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "salary_slips_slip_number_key" ON "salary_slips"("slip_number");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "salary_slips_verification_token_key" ON "salary_slips"("verification_token");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "salary_slips_employee_id_salary_year_salary_month_idx" ON "salary_slips"("employee_id", "salary_year", "salary_month");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "salary_slips_employee_id_period_start_period_end_idx" ON "salary_slips"("employee_id", "period_start", "period_end");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'salary_structures_employee_id_fkey') THEN
        ALTER TABLE "salary_structures" ADD CONSTRAINT "salary_structures_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'salary_slips_employee_id_fkey') THEN
        ALTER TABLE "salary_slips" ADD CONSTRAINT "salary_slips_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;
