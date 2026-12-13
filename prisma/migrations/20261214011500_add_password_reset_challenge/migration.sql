-- CreateTable
CREATE TABLE IF NOT EXISTS "password_reset_challenges" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "email" TEXT NOT NULL,
    "otp_digest" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "resend_count" INTEGER NOT NULL DEFAULT 0,
    "last_sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verified_at" TIMESTAMP(3),
    "reset_token_digest" TEXT,
    "reset_token_expires_at" TIMESTAMP(3),
    "used_at" TIMESTAMP(3),
    "invalidated_at" TIMESTAMP(3),
    "requested_ip" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "password_reset_challenges_reset_token_digest_key" ON "password_reset_challenges"("reset_token_digest");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "password_reset_challenges_user_id_role_used_at_invalidated_idx" ON "password_reset_challenges"("user_id", "role", "used_at", "invalidated_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "password_reset_challenges_email_role_created_at_idx" ON "password_reset_challenges"("email", "role", "created_at");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'password_reset_challenges_user_id_fkey'
    ) THEN
        ALTER TABLE "password_reset_challenges"
        ADD CONSTRAINT "password_reset_challenges_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
