-- Migration 014: Payment orders (GS-049)
-- All amounts stored in paise (integer). No floating-point money.

CREATE TABLE IF NOT EXISTS payment_orders (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  uid                 TEXT        NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  booking_id          UUID        REFERENCES bookings(id) ON DELETE SET NULL,  -- NULL for subscription payments
  provider            TEXT        NOT NULL DEFAULT 'razorpay'
                      CHECK (provider IN ('razorpay', 'stripe')),
  provider_order_id   TEXT        UNIQUE NOT NULL,      -- e.g. 'order_XXXXXXXXXX'
  amount_paise        INT         NOT NULL CHECK (amount_paise > 0),
  currency            TEXT        NOT NULL DEFAULT 'INR',
  status              TEXT        NOT NULL DEFAULT 'created'
                      CHECK (status IN ('created', 'attempted', 'paid', 'failed', 'refunded')),
  provider_payment_id TEXT,                             -- e.g. 'pay_XXXXXXXXXX'
  refund_id           TEXT,                             -- e.g. 'rfnd_XXXXXXXXXX'
  invoice_number      TEXT        UNIQUE,               -- INV-YYYYMMDD-XXXX format
  receipt_url         TEXT,
  purpose             TEXT        NOT NULL DEFAULT 'booking'
                      CHECK (purpose IN ('booking', 'subscription')),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER payment_orders_updated_at
  BEFORE UPDATE ON payment_orders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_payment_orders_uid    ON payment_orders (uid, created_at DESC);
CREATE INDEX idx_payment_orders_booking ON payment_orders (booking_id);
CREATE INDEX idx_payment_orders_status  ON payment_orders (status);

-- Sequence for human-readable invoice numbers (INV-YYYYMMDD-XXXX)
CREATE SEQUENCE IF NOT EXISTS invoice_seq START 1000 INCREMENT 1;
