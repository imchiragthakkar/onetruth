-- Migration 003: Keyset pagination support for messages + message_count on sessions
-- Depends on: 001_initial_schema.sql

-- Compound index for efficient keyset pagination on messages
CREATE UNIQUE INDEX IF NOT EXISTS messages_session_keyset_idx
  ON messages (session_id, created_at ASC, id ASC);

-- message_count on sessions for quick display without COUNT(*)
ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS message_count INTEGER NOT NULL DEFAULT 0;

-- Keep message_count accurate via trigger
CREATE OR REPLACE FUNCTION increment_message_count()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE sessions SET message_count = message_count + 1 WHERE id = NEW.session_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION decrement_message_count()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE sessions SET message_count = GREATEST(message_count - 1, 0) WHERE id = OLD.session_id;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'messages_count_insert') THEN
    CREATE TRIGGER messages_count_insert AFTER INSERT ON messages FOR EACH ROW EXECUTE FUNCTION increment_message_count();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'messages_count_delete') THEN
    CREATE TRIGGER messages_count_delete AFTER DELETE ON messages FOR EACH ROW EXECUTE FUNCTION decrement_message_count();
  END IF;
END $$;
