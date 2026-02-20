-- Migration 005: Feature flags table with seed data
-- Depends on: 001_initial_schema.sql

CREATE TABLE IF NOT EXISTS feature_flags (
  key         TEXT PRIMARY KEY,
  value       JSONB    NOT NULL DEFAULT 'true',
  enabled     BOOLEAN  NOT NULL DEFAULT TRUE,
  description TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-bump updated_at on change
CREATE TRIGGER feature_flags_updated_at
  BEFORE UPDATE ON feature_flags
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Seed: core flags for staged rollout
INSERT INTO feature_flags (key, value, enabled, description) VALUES
  ('ai_streaming',        '"true"',  TRUE,  'Enable character-by-character AI streaming response'),
  ('memory_enabled',      '"true"',  TRUE,  'Enable cross-session memory / personalisation'),
  ('pro_booking',         '"false"', FALSE, 'Enable professional session booking (Pro tier)'),
  ('crisis_escalation',   '"true"',  TRUE,  'Enable auto-escalation to crisis helpline data'),
  ('questioning_ladder',  '"true"',  TRUE,  'Enable 5-7 layer questioning ladder'),
  ('insights_generation', '"false"', FALSE, 'Enable AI-generated session insights (beta)')
ON CONFLICT (key) DO NOTHING;
