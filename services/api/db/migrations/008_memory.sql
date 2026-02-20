-- Migration 008: opt-in user memory store (GS-032)
-- Stores only non-sensitive preferences/goals — NOT raw conversation content.
-- Depends on: 001_initial_schema.sql

CREATE TABLE IF NOT EXISTS user_memory (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  uid         TEXT        NOT NULL,            -- firebase uid (owner-scoped)
  key         TEXT        NOT NULL,            -- e.g. 'primary_goal', 'preferred_tone', 'challenge_theme'
  value       TEXT        NOT NULL,            -- short extracted preference or goal
  source      TEXT        DEFAULT 'ai',        -- 'ai' | 'user'
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at  TIMESTAMPTZ,                     -- nullable; NULL = no expiry
  UNIQUE (uid, key)                            -- one value per key per user
);

-- Index for fast per-user lookups
CREATE INDEX idx_user_memory_uid ON user_memory (uid);

-- RLS: user can only read/write their own memory
ALTER TABLE user_memory ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_memory_owner ON user_memory
  USING (uid = current_setting('app.current_uid', TRUE));

CREATE POLICY user_memory_insert ON user_memory
  FOR INSERT WITH CHECK (uid = current_setting('app.current_uid', TRUE));
