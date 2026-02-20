-- Migration 018: Reports / Moderation queue (GS-061)

CREATE TABLE IF NOT EXISTS reports (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      UUID REFERENCES sessions(id) ON DELETE SET NULL,
    uid             TEXT NOT NULL,
    category        TEXT NOT NULL CHECK (category IN (
                        'harmful_content', 'inappropriate_behavior',
                        'technical_issue', 'billing', 'privacy', 'other'
                    )),
    description     TEXT NOT NULL CHECK (length(description) <= 2000),
    status          TEXT NOT NULL DEFAULT 'open' CHECK (
                        status IN ('open', 'under_review', 'resolved', 'dismissed')
                    ),
    assigned_to     TEXT,                -- support team member email/id
    response_note   TEXT,                -- internal note from support team
    resolved_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for support queue queries
CREATE INDEX IF NOT EXISTS idx_reports_status     ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_uid        ON reports(uid);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports(created_at DESC);
