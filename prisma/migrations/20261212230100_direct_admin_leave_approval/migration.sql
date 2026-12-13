-- Non-destructive migration: Direct Admin Leave Approval workflow
-- 1. Add PENDING_ADMIN_APPROVAL enum value if not already present
ALTER TYPE "LeaveRequestStatus" ADD VALUE IF NOT EXISTS 'PENDING_ADMIN_APPROVAL';

-- 2. Add Admin decision audit columns to LeaveRequest
ALTER TABLE "LeaveRequest"
  ADD COLUMN IF NOT EXISTS "adminDecisionAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "adminDecisionBy" TEXT,
  ADD COLUMN IF NOT EXISTS "adminRemarks" TEXT;
