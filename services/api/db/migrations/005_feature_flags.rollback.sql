-- Migration 005 rollback
DROP TRIGGER IF EXISTS feature_flags_updated_at ON feature_flags;
DROP TABLE IF EXISTS feature_flags;
