-- Non-destructive migration: AdminProfile table for multi-admin management
CREATE TABLE IF NOT EXISTS "admin_profiles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "admin_code" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone_number" TEXT,
    "designation" TEXT NOT NULL DEFAULT 'Administrator',
    "is_super_admin" BOOLEAN NOT NULL DEFAULT false,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admin_profiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "admin_profiles_user_id_key" ON "admin_profiles"("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "admin_profiles_admin_code_key" ON "admin_profiles"("admin_code");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'admin_profiles_user_id_fkey'
  ) THEN
    ALTER TABLE "admin_profiles"
      ADD CONSTRAINT "admin_profiles_user_id_fkey"
      FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
