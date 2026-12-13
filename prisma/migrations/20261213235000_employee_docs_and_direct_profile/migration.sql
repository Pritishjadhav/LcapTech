-- Non-destructive migration: Persistent DB-backed employee document columns
ALTER TABLE "employee_profiles"
  ADD COLUMN IF NOT EXISTS "aadhaar_doc_url" TEXT,
  ADD COLUMN IF NOT EXISTS "aadhaar_doc_name" TEXT,
  ADD COLUMN IF NOT EXISTS "pan_doc_url" TEXT,
  ADD COLUMN IF NOT EXISTS "pan_doc_name" TEXT,
  ADD COLUMN IF NOT EXISTS "other_docs" JSONB;
