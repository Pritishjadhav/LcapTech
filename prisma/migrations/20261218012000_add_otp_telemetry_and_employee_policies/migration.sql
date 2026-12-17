-- CreateTable
CREATE TABLE IF NOT EXISTS "otp_usage_events" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "event_type" TEXT NOT NULL,
    "ip_address" TEXT,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_usage_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "employee_otp_policies" (
    "id" TEXT NOT NULL,
    "employee_id" TEXT NOT NULL,
    "custom_hourly_limit_enabled" BOOLEAN NOT NULL DEFAULT false,
    "custom_hourly_limit" INTEGER,
    "custom_daily_limit_enabled" BOOLEAN NOT NULL DEFAULT false,
    "custom_daily_limit" INTEGER,
    "custom_monthly_limit_enabled" BOOLEAN NOT NULL DEFAULT false,
    "custom_monthly_limit" INTEGER,
    "locked_until" TIMESTAMP(3),
    "lock_reason" TEXT,
    "updated_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_otp_policies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "otp_usage_events_created_at_idx" ON "otp_usage_events"("created_at");
CREATE INDEX IF NOT EXISTS "otp_usage_events_user_id_event_type_created_at_idx" ON "otp_usage_events"("user_id", "event_type", "created_at");
CREATE INDEX IF NOT EXISTS "otp_usage_events_email_event_type_created_at_idx" ON "otp_usage_events"("email", "event_type", "created_at");
CREATE INDEX IF NOT EXISTS "otp_usage_events_ip_address_event_type_created_at_idx" ON "otp_usage_events"("ip_address", "event_type", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "employee_otp_policies_employee_id_key" ON "employee_otp_policies"("employee_id");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "employee_otp_policies" ADD CONSTRAINT "employee_otp_policies_employee_id_fkey"
    FOREIGN KEY ("employee_id") REFERENCES "employee_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
