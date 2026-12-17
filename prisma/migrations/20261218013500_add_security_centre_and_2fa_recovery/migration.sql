-- AlterTable
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "two_factor_recovery_codes" JSONB,
  ADD COLUMN IF NOT EXISTS "two_factor_last_otp_step" TEXT,
  ADD COLUMN IF NOT EXISTS "last_password_changed_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "sessions"
  ADD COLUMN IF NOT EXISTS "last_active_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE IF NOT EXISTS "login_activities" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "status" TEXT NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "device_name" TEXT,
    "browser" TEXT,
    "os" TEXT,
    "failure_reason" TEXT,
    "is_suspicious" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "login_activities_user_id_created_at_idx" ON "login_activities"("user_id", "created_at");
CREATE INDEX IF NOT EXISTS "login_activities_email_created_at_idx" ON "login_activities"("email", "created_at");
CREATE INDEX IF NOT EXISTS "login_activities_status_created_at_idx" ON "login_activities"("status", "created_at");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "login_activities" ADD CONSTRAINT "login_activities_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
