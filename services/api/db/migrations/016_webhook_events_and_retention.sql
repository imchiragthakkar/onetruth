-- Migration 016: Webhook event log for idempotency — GS-052
-- Each inbound webhook event is recorded exactly once (provider_event_id UNIQUE).
-- Processing is skipped if event is already in state 'processed'.

CREATE TABLE IF NOT EXISTS webhook_events (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  provider          TEXT        NOT NULL,                       -- 'razorpay' | 'stripe'
  event_type        TEXT        NOT NULL,                       -- 'payment.authorized' etc.
  provider_event_id TEXT        UNIQUE NOT NULL,               -- idempotency key from provider
  payload           JSONB       NOT NULL,
  status            TEXT        NOT NULL DEFAULT 'received'
                    CHECK (status IN ('received', 'processed', 'failed')),
  processed_at      TIMESTAMPTZ,
  error_message     TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_webhook_events_provider_event ON webhook_events (provider_event_id);
CREATE INDEX idx_webhook_events_status         ON webhook_events (status, created_at DESC);

-- Migration 017: Add deleted_at to sessions for soft-delete retention — GS-057
-- (only if column doesn't already exist)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='sessions' AND column_name='deleted_at'
  ) THEN
    ALTER TABLE sessions ADD COLUMN deleted_at TIMESTAMPTZ;
  END IF;
END $$;

-- Add deletion_requested_at to users for GDPR hard-delete grace period
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='users' AND column_name='deletion_requested_at'
  ) THEN
    ALTER TABLE users ADD COLUMN deletion_requested_at TIMESTAMPTZ;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_sessions_deleted_at ON sessions (deleted_at NULLS FIRST);
