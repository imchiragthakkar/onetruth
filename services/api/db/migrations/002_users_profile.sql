-- Migration 002: Extend users table with full profile fields
-- Depends on: 001_initial_schema.sql

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email          TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS display_name   TEXT,
  ADD COLUMN IF NOT EXISTS language       TEXT NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS tone_level     SMALLINT NOT NULL DEFAULT 2
    CHECK (tone_level BETWEEN 1 AND 3);  -- 1=simple, 2=standard, 3=deep

-- Index for email lookup (e.g. export requests)
CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users (email) WHERE email IS NOT NULL;

COMMENT ON COLUMN users.tone_level IS '1=simple (teen), 2=standard (young adult/adult), 3=deep (elder/advanced)';
COMMENT ON COLUMN users.language   IS 'BCP-47 language code, default en';
