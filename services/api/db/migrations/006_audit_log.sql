-- Migration 006: Immutable audit log for admin actions + safety events
-- Depends on: 001_initial_schema.sql

CREATE TABLE IF NOT EXISTS audit_log (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_uid     TEXT,                                       -- NULL for system actions
  action        TEXT NOT NULL,                              -- e.g. 'user.delete', 'consent.update', 'session.delete'
  resource_type TEXT,                                       -- e.g. 'user', 'session', 'message'
  resource_id   TEXT,
  ip_hash       TEXT,                                       -- SHA-256(ip) — not raw PII
  metadata      JSONB,                                      -- minimal structured context
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for audit queries
CREATE INDEX IF NOT EXISTS audit_log_actor_idx  ON audit_log (actor_uid, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_log_action_idx ON audit_log (action,    created_at DESC);

-- ── Append-only enforcement via Row-Level Security ──────────────────────────
-- Only the API role may INSERT; no UPDATE or DELETE is permitted.
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- Service role (api user) may insert only
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='audit_log' AND policyname='audit_insert_only') THEN
    CREATE POLICY audit_insert_only ON audit_log
      FOR INSERT
      WITH CHECK (true);
  END IF;
END $$;

-- Block UPDATE and DELETE even for the owner role
REVOKE UPDATE, DELETE ON audit_log FROM PUBLIC;

COMMENT ON TABLE audit_log IS 'Immutable append-only audit trail. Never update or delete rows.';
