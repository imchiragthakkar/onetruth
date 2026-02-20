-- Migration 003 rollback: remove pagination additions
DROP TRIGGER IF EXISTS messages_count_insert ON messages;
DROP TRIGGER IF EXISTS messages_count_delete ON messages;
DROP FUNCTION IF EXISTS increment_message_count();
DROP FUNCTION IF EXISTS decrement_message_count();
ALTER TABLE sessions DROP COLUMN IF EXISTS message_count;
DROP INDEX IF EXISTS messages_session_keyset_idx;
