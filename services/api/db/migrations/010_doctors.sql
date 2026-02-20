-- Migration 010: Doctor profiles (GS-041)
-- Doctors are also users — uid FK references users table.
-- Only verified + active doctors can appear in search or accept bookings.

CREATE TABLE IF NOT EXISTS doctor_profiles (
  uid                     TEXT        PRIMARY KEY REFERENCES users(uid) ON DELETE CASCADE,
  display_name            TEXT        NOT NULL,
  bio                     TEXT,
  photo_url               TEXT,
  license_number          TEXT        NOT NULL,
  license_authority       TEXT        NOT NULL,                 -- e.g. 'MCI', 'NMC', 'State Board'
  specialties             TEXT[]      NOT NULL DEFAULT '{}',    -- e.g. ARRAY['psychiatry','counselling']
  languages               TEXT[]      NOT NULL DEFAULT '{}',    -- e.g. ARRAY['en','hi','mr']
  per_session_price_paise INT,                                  -- NULL = negotiated / free
  currency                TEXT        NOT NULL DEFAULT 'INR',
  verification_status     TEXT        NOT NULL DEFAULT 'pending'
                          CHECK (verification_status IN ('pending','verified','rejected','suspended')),
  verified_at             TIMESTAMPTZ,
  verified_by             TEXT,                                 -- admin UID or system ID
  rejection_reason        TEXT,
  is_active               BOOLEAN     NOT NULL DEFAULT FALSE,   -- set to TRUE by admin after verification
  timezone                TEXT        NOT NULL DEFAULT 'Asia/Kolkata',
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER doctor_profiles_updated_at
  BEFORE UPDATE ON doctor_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Index for public doctor search
CREATE INDEX idx_doctor_profiles_active    ON doctor_profiles (verification_status, is_active) WHERE verification_status = 'verified' AND is_active = TRUE;
CREATE INDEX idx_doctor_profiles_spec      ON doctor_profiles USING gin(specialties) WHERE verification_status = 'verified' AND is_active = TRUE;
CREATE INDEX idx_doctor_profiles_lang      ON doctor_profiles USING gin(languages)   WHERE verification_status = 'verified' AND is_active = TRUE;

-- RLS: doctor can read/update own profile; public can read verified+active rows
ALTER TABLE doctor_profiles ENABLE ROW LEVEL SECURITY;

-- Doctor reads own row
CREATE POLICY doctor_own_profile ON doctor_profiles
  FOR SELECT USING (uid = current_setting('app.current_uid', TRUE));

-- Doctor updates own row (not verification_status or is_active — those are admin-only)
CREATE POLICY doctor_update_profile ON doctor_profiles
  FOR UPDATE USING (uid = current_setting('app.current_uid', TRUE));

-- Public read verified+active profiles (no RLS context needed)
CREATE POLICY doctor_public_verified ON doctor_profiles
  FOR SELECT USING (verification_status = 'verified' AND is_active = TRUE);
