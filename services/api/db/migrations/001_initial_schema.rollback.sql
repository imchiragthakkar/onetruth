-- Rollback 001: Drop all Guru Sahayak tables and extensions
-- WARNING: This is destructive. All data will be lost.
-- Run with: node db/rollback.js 001

DROP TRIGGER IF EXISTS users_updated_at    ON users;
DROP TRIGGER IF EXISTS sessions_updated_at ON sessions;
DROP FUNCTION IF EXISTS set_updated_at();

DROP TABLE IF EXISTS consent_log CASCADE;
DROP TABLE IF EXISTS messages    CASCADE;
DROP TABLE IF EXISTS sessions    CASCADE;
DROP TABLE IF EXISTS users       CASCADE;
