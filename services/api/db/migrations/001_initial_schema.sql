-- Migration 001: Initial schema for Guru Sahayak
-- Created: 2025
-- Run with: node db/migrate.js

-- ── Extensions ────────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Table: users ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  uid                  TEXT PRIMARY KEY,               -- Firebase UID
  age_band             TEXT CHECK (age_band IN ('teen','young_adult','adult','elder')),
  is_minor             BOOLEAN NOT NULL DEFAULT FALSE,
  onboarding_complete  BOOLEAN NOT NULL DEFAULT FALSE,
  consent_version      TEXT,
  consent_accepted_at  TIMESTAMPTZ,
  memory_enabled       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Table: sessions ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sessions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  uid         TEXT NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  category    TEXT NOT NULL CHECK (category IN ('career','emotional','relationships','purpose')),
  summary     TEXT,
  root_cause  TEXT,
  actions     TEXT[],
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS sessions_uid_created ON sessions (uid, created_at DESC);

-- ── Table: messages ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('user','ai')),
  content     TEXT NOT NULL,
  why_asking  TEXT,                                   -- AI-populated microcopy
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS messages_session_id ON messages (session_id, created_at ASC);

-- ── Table: consent_log ────────────────────────────────────────────────────────
-- Immutable audit trail for DPDP / GDPR compliance
CREATE TABLE IF NOT EXISTS consent_log (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  uid              TEXT NOT NULL,                     -- NOT fk-constrained (user may be deleted)
  event            TEXT NOT NULL CHECK (event IN ('granted','revoked','updated')),
  consent_version  TEXT NOT NULL,
  ip_hash          TEXT,                              -- SHA-256 of IP for audit (not PII)
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS consent_log_uid ON consent_log (uid, created_at DESC);

-- ── Triggers: updated_at auto-bump ────────────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'users_updated_at') THEN
    CREATE TRIGGER users_updated_at   BEFORE UPDATE ON users   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'sessions_updated_at') THEN
    CREATE TRIGGER sessions_updated_at BEFORE UPDATE ON sessions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
END $$;
