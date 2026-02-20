-- Migration 002 rollback: remove profile columns from users
ALTER TABLE users
  DROP COLUMN IF EXISTS email,
  DROP COLUMN IF EXISTS display_name,
  DROP COLUMN IF EXISTS language,
  DROP COLUMN IF EXISTS tone_level;

DROP INDEX IF EXISTS users_email_idx;
