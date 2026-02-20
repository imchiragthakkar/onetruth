-- Migration 012: Bookings (GS-043)
-- Slots are locked when a booking is created; double-booking prevented via doctor_slots.booked_count.

CREATE TABLE IF NOT EXISTS bookings (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uid        TEXT        NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  doctor_uid      TEXT        NOT NULL REFERENCES doctor_profiles(uid),
  slot_id         UUID        NOT NULL REFERENCES doctor_slots(id),
  session_id      UUID        REFERENCES sessions(id) ON DELETE SET NULL, -- link to AI chat context
  status          TEXT        NOT NULL DEFAULT 'confirmed'
                  CHECK (status IN ('pending_payment', 'confirmed', 'completed', 'cancelled', 'no_show', 'refunded')),
  cancel_reason   TEXT,
  cancelled_at    TIMESTAMPTZ,
  cancelled_by    TEXT        CHECK (cancelled_by IN ('user', 'doctor', 'system')),
  notes           TEXT,                                                    -- private, doctor-only
  reminder_sent_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- A user cannot book the same slot twice
  UNIQUE (user_uid, slot_id)
);

CREATE TRIGGER bookings_updated_at
  BEFORE UPDATE ON bookings FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_bookings_user   ON bookings (user_uid, created_at DESC);
CREATE INDEX idx_bookings_doctor ON bookings (doctor_uid, created_at DESC);
CREATE INDEX idx_bookings_slot   ON bookings (slot_id);
CREATE INDEX idx_bookings_status ON bookings (status, created_at DESC);

-- RLS: users see own bookings; doctors see bookings on their slots
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY bookings_user_own ON bookings
  FOR SELECT USING (user_uid = current_setting('app.current_uid', TRUE));

CREATE POLICY bookings_doctor_own ON bookings
  FOR SELECT USING (doctor_uid = current_setting('app.current_uid', TRUE));
