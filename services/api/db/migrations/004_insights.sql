-- Migration 004: Insights / journaling storage (summaries, 4 lenses, action plans)
-- Depends on: 001_initial_schema.sql, 003_messages_pagination.sql

CREATE TABLE IF NOT EXISTS insights (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id          UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  uid                 TEXT NOT NULL REFERENCES users(uid)   ON DELETE CASCADE,
  summary             TEXT,                -- Free-form narrative summary of the session
  root_cause          TEXT,                -- Identified root cause
  -- 4-lens structured response (GS-029)
  practical_step      TEXT,                -- Concrete action this week
  psychological_view  TEXT,                -- Cognitive reframe / pattern recognition
  spiritual_view      TEXT,                -- Optional Vedantic / mindfulness lens
  routine_suggestion  TEXT,                -- Daily non-medical habit
  -- Action plan
  actions             TEXT[]  DEFAULT '{}',
  -- AI metadata
  ai_model            TEXT,                -- e.g. 'gemini-2.0-flash'
  ladder_stage        TEXT,                -- Final questioning ladder stage reached
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One insight row per session (upsert target)
CREATE UNIQUE INDEX IF NOT EXISTS insights_session_id_idx ON insights (session_id);

-- List by user, newest first
CREATE INDEX IF NOT EXISTS insights_uid_created_idx ON insights (uid, created_at DESC);

-- Auto-bump updated_at
CREATE TRIGGER insights_updated_at
  BEFORE UPDATE ON insights
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();   -- reuse trigger fn from migration 001
