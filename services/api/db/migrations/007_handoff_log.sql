-- Migration 007: Human handoff event log (minimal PII)
-- Depends on: 001_initial_schema.sql, 006_audit_log.sql

CREATE TABLE IF NOT EXISTS handoff_log (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  uid_hash     TEXT        NOT NULL,            -- SHA-256 of firebase uid (no raw PII)
  session_id   UUID        REFERENCES sessions(id) ON DELETE SET NULL,
  risk_level   TEXT        NOT NULL CHECK (risk_level IN ('medium', 'high')),
  signals      TEXT[]      NOT NULL DEFAULT '{}',
  status       TEXT        NOT NULL DEFAULT 'pending'
                           CHECK (status IN ('pending', 'reviewed', 'resolved', 'false_positive')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: restrict SELECT to service_role (admin); anyone can INSERT (via API auth check)
ALTER TABLE handoff_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY handoff_insert_policy ON handoff_log
  FOR INSERT WITH CHECK (TRUE);  -- API layer controls who can call POST /safety/handoff

CREATE POLICY handoff_admin_select ON handoff_log
  FOR SELECT USING (current_setting('role', TRUE) = 'service_role');

-- Prevent users from updating or deleting records
REVOKE UPDATE, DELETE ON handoff_log FROM PUBLIC;

-- Index for admin review queue
CREATE INDEX idx_handoff_log_status ON handoff_log (status, created_at DESC);
CREATE INDEX idx_handoff_log_uid    ON handoff_log (uid_hash, created_at DESC);
