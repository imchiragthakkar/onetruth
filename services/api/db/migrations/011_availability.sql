-- Migration 011: Doctor availability templates + materialised slots (GS-042)
-- Double-booking prevented at DB level via UNIQUE constraint.

-- ── Weekly availability templates ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS doctor_availability (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_uid          TEXT        NOT NULL REFERENCES doctor_profiles(uid) ON DELETE CASCADE,
  day_of_week         SMALLINT    NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sun, 6=Sat
  start_time          TIME        NOT NULL,
  end_time            TIME        NOT NULL CHECK (end_time > start_time),
  slot_duration_mins  SMALLINT    NOT NULL DEFAULT 60 CHECK (slot_duration_mins IN (30, 45, 60, 90, 120)),
  timezone            TEXT        NOT NULL DEFAULT 'Asia/Kolkata',
  valid_from          DATE        NOT NULL DEFAULT CURRENT_DATE,
  valid_until         DATE,                                    -- NULL = indefinite
  is_active           BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (doctor_uid, day_of_week, start_time, valid_from)
);

CREATE INDEX idx_availability_doctor ON doctor_availability (doctor_uid);

-- ── Materialised slots ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS doctor_slots (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_uid    TEXT        NOT NULL REFERENCES doctor_profiles(uid) ON DELETE CASCADE,
  starts_at     TIMESTAMPTZ NOT NULL,
  ends_at       TIMESTAMPTZ NOT NULL CHECK (ends_at > starts_at),
  status        TEXT        NOT NULL DEFAULT 'open'
                CHECK (status IN ('open', 'booked', 'blocked', 'cancelled')),
  capacity      SMALLINT    NOT NULL DEFAULT 1,
  booked_count  SMALLINT    NOT NULL DEFAULT 0 CHECK (booked_count >= 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (doctor_uid, starts_at)                              -- DB-level double-booking prevention
);

CREATE INDEX idx_slots_doctor_status ON doctor_slots (doctor_uid, starts_at, status);
CREATE INDEX idx_slots_open          ON doctor_slots (starts_at, status) WHERE status = 'open';
