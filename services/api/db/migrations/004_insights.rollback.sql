-- Migration 004 rollback: drop insights table
DROP TRIGGER IF EXISTS insights_updated_at ON insights;
DROP TABLE IF EXISTS insights;
