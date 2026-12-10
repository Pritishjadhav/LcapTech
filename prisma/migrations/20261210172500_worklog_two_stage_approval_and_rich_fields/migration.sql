-- AlterEnum
ALTER TYPE "PayrollStatus" ADD VALUE 'PAYMENT_PENDING';

-- AlterEnum
BEGIN;
CREATE TYPE "WorkLogApprovalStatus_new" AS ENUM ('DRAFT', 'PENDING_MANAGER_APPROVAL', 'MANAGER_APPROVED', 'MANAGER_REJECTED', 'RETURNED_FOR_CORRECTION', 'PENDING_ADMIN_APPROVAL', 'ADMIN_APPROVED', 'ADMIN_REJECTED');
ALTER TABLE "public"."work_logs" ALTER COLUMN "approval_status" DROP DEFAULT;
ALTER TABLE "public"."work_logs" ALTER COLUMN "approval_status" TYPE "WorkLogApprovalStatus_new" USING (
  CASE "approval_status"::text
    WHEN 'PENDING_APPROVAL' THEN 'PENDING_MANAGER_APPROVAL'
    WHEN 'APPROVED' THEN 'ADMIN_APPROVED'
    WHEN 'REJECTED' THEN 'MANAGER_REJECTED'
    ELSE "approval_status"::text
  END::"WorkLogApprovalStatus_new"
);
ALTER TYPE "WorkLogApprovalStatus" RENAME TO "WorkLogApprovalStatus_old";
ALTER TYPE "WorkLogApprovalStatus_new" RENAME TO "WorkLogApprovalStatus";
DROP TYPE "public"."WorkLogApprovalStatus_old";
ALTER TABLE "public"."work_logs" ALTER COLUMN "approval_status" SET DEFAULT 'DRAFT';
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "WorkLogPaymentStatus_new" AS ENUM ('UNPAID', 'SALARY_CALCULATED', 'PAYMENT_PENDING', 'PAID');
ALTER TABLE "public"."work_logs" ALTER COLUMN "payment_status" DROP DEFAULT;
ALTER TABLE "public"."work_logs" ALTER COLUMN "payment_status" TYPE "WorkLogPaymentStatus_new" USING (
  CASE "payment_status"::text
    WHEN 'PAYMENT_RECORDED' THEN 'SALARY_CALCULATED'
    ELSE "payment_status"::text
  END::"WorkLogPaymentStatus_new"
);
ALTER TYPE "WorkLogPaymentStatus" RENAME TO "WorkLogPaymentStatus_old";
ALTER TYPE "WorkLogPaymentStatus_new" RENAME TO "WorkLogPaymentStatus";
DROP TYPE "public"."WorkLogPaymentStatus_old";
ALTER TABLE "public"."work_logs" ALTER COLUMN "payment_status" SET DEFAULT 'UNPAID';
COMMIT;

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "metadata" JSONB;

-- AlterTable
ALTER TABLE "work_logs" ADD COLUMN     "admin_approved_at" TIMESTAMP(3),
ADD COLUMN     "admin_approved_by" TEXT,
ADD COLUMN     "admin_remarks" TEXT,
ADD COLUMN     "attachment_name" TEXT,
ADD COLUMN     "attachment_path" TEXT,
ADD COLUMN     "break_minutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "end_time" TEXT,
ADD COLUMN     "manager_approved_at" TIMESTAMP(3),
ADD COLUMN     "manager_approved_by" TEXT,
ADD COLUMN     "manager_remarks" TEXT,
ADD COLUMN     "remarks" TEXT,
ADD COLUMN     "start_time" TEXT;
