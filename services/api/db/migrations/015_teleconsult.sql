-- Migration 015: Teleconsult sessions (GS-044)
-- Pluggable provider: daily.co / jitsi / agora. Swap via 'provider' field.

CREATE TABLE IF NOT EXISTS consult_sessions (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id        UUID        UNIQUE NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  provider          TEXT        NOT NULL DEFAULT 'daily'
                    CHECK (provider IN ('daily', 'jitsi', 'agora')),
  room_url          TEXT        NOT NULL,
  room_token        TEXT,                                     -- time-limited participant token
  token_expires_at  TIMESTAMPTZ,                             -- enforce expiry server-side
  doctor_token      TEXT,                                    -- separate token for doctor (host)
  started_at        TIMESTAMPTZ,
  ended_at          TIMESTAMPTZ,
  recording_url     TEXT,                                    -- future: post-consult recording
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- care_plans: lightweight post-consult plan (GS-046)
CREATE TABLE IF NOT EXISTS care_plans (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id      UUID        UNIQUE NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  doctor_uid      TEXT        NOT NULL REFERENCES doctor_profiles(uid),
  next_steps      TEXT[]      NOT NULL DEFAULT '{}',
  follow_up_date  DATE,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER care_plans_updated_at
  BEFORE UPDATE ON care_plans
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- RLS: user can read own care plan; doctor can read/write their plans
ALTER TABLE consult_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE care_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY consult_sessions_participant ON consult_sessions
  FOR SELECT USING (
    booking_id IN (
      SELECT id FROM bookings
       WHERE user_uid = current_setting('app.current_uid', TRUE)
          OR doctor_uid = current_setting('app.current_uid', TRUE)
    )
  );

CREATE POLICY care_plans_doctor ON care_plans
  FOR ALL USING (doctor_uid = current_setting('app.current_uid', TRUE));

CREATE POLICY care_plans_user ON care_plans
  FOR SELECT USING (
    booking_id IN (
      SELECT id FROM bookings WHERE user_uid = current_setting('app.current_uid', TRUE)
    )
  );
