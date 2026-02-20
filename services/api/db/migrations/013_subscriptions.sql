-- Migration 013: Subscription tiers + user subscriptions (GS-048)
-- All monetary values in paise (1 INR = 100 paise) to avoid floating-point issues.

-- ── Tiers ──────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS subscription_tiers (
  id                    TEXT        PRIMARY KEY,            -- 'free' | 'basic' | 'pro'
  display_name          TEXT        NOT NULL,
  price_paise_monthly   INT         NOT NULL DEFAULT 0,     -- 0 = free
  price_paise_annual    INT         NOT NULL DEFAULT 0,
  entitlements          JSONB       NOT NULL DEFAULT '{}',  -- feature flags per tier
  is_active             BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed tiers
INSERT INTO subscription_tiers (id, display_name, price_paise_monthly, price_paise_annual, entitlements) VALUES
  -- Free: unlimited AI sessions, no bookings, no memory, no wisdom
  ('free', 'Free',
   0, 0,
   '{
     "ai_sessions": -1,
     "bookings_per_month": 0,
     "memory": false,
     "wisdom": false,
     "insights": false,
     "crisis_help": true
   }'::jsonb),

  -- Basic: ₹299/mo  ₹2999/yr (save ~16%)
  ('basic', 'Basic',
   29900, 299900,
   '{
     "ai_sessions": -1,
     "bookings_per_month": 1,
     "memory": true,
     "wisdom": true,
     "insights": true,
     "crisis_help": true
   }'::jsonb),

  -- Pro: ₹699/mo  ₹6999/yr (save ~17%)
  ('pro', 'Pro',
   69900, 699900,
   '{
     "ai_sessions": -1,
     "bookings_per_month": 4,
     "memory": true,
     "wisdom": true,
     "insights": true,
     "unlimited_bookings": true,
     "crisis_help": true
   }'::jsonb)

ON CONFLICT (id) DO NOTHING;

-- ── User subscriptions ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_subscriptions (
  id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  uid                     TEXT        NOT NULL UNIQUE,           -- one active sub per user
  tier_id                 TEXT        NOT NULL REFERENCES subscription_tiers(id),
  status                  TEXT        NOT NULL DEFAULT 'active'
                          CHECK (status IN ('active', 'cancelled', 'expired', 'past_due')),
  current_period_start    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  current_period_end      TIMESTAMPTZ,                           -- NULL = free (no expiry)
  payment_provider_id     TEXT,                                  -- Razorpay subscription ID
  cancelled_at            TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER user_subscriptions_updated_at
  BEFORE UPDATE ON user_subscriptions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_user_subscriptions_uid ON user_subscriptions (uid);

-- RLS: only own row readable; INSERT via API with service account
ALTER TABLE user_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_subscriptions_owner ON user_subscriptions
  USING (uid = current_setting('app.current_uid', TRUE));

-- Seed: give all existing users a free tier subscription so entitlements always resolve
INSERT INTO user_subscriptions (uid, tier_id, status, current_period_end)
  SELECT uid, 'free', 'active', NULL FROM users
  ON CONFLICT (uid) DO NOTHING;
