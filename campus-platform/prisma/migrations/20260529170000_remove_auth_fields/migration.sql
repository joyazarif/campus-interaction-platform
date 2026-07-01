-- Remove deprecated auth/session columns from User
ALTER TABLE "User"
DROP COLUMN IF EXISTS "passwordHash",
DROP COLUMN IF EXISTS "refreshTokenHash";
