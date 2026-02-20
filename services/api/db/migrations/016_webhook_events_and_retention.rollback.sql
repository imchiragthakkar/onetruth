-- Migration 016/017 rollback
ALTER TABLE users    DROP COLUMN IF EXISTS deletion_requested_at;
ALTER TABLE sessions DROP COLUMN IF EXISTS deleted_at;
DROP TABLE IF EXISTS webhook_events;
