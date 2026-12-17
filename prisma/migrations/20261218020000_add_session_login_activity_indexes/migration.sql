-- CreateIndex
CREATE INDEX IF NOT EXISTS "sessions_last_active_at_idx" ON "sessions"("last_active_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "sessions_revoked_at_expires_at_last_active_at_idx" ON "sessions"("revoked_at", "expires_at", "last_active_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "login_activities_role_created_at_idx" ON "login_activities"("role", "created_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "login_activities_created_at_idx" ON "login_activities"("created_at");
