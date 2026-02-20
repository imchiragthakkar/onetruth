-- Migration 009: Approved wisdom content store (GS-033)

CREATE TABLE IF NOT EXISTS wisdom_content (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type   TEXT        NOT NULL CHECK (source_type IN ('vedanta', 'ayurveda', 'psychology', 'mindfulness', 'other')),
  title         TEXT        NOT NULL,
  body          TEXT        NOT NULL,
  tags          TEXT[]      NOT NULL DEFAULT '{}',
  approved      BOOLEAN     NOT NULL DEFAULT FALSE,  -- only approved rows are retrievable
  reviewed_by   TEXT,                                -- reviewer identifier (not user PII)
  reviewed_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER wisdom_content_updated_at
  BEFORE UPDATE ON wisdom_content
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Performance: queries always filter approved=TRUE
CREATE INDEX idx_wisdom_content_approved_tags ON wisdom_content USING gin(tags) WHERE approved = TRUE;
CREATE INDEX idx_wisdom_content_source        ON wisdom_content (source_type) WHERE approved = TRUE;

-- Seed: a small initial approved set for development
INSERT INTO wisdom_content (source_type, title, body, tags, approved, reviewed_by, reviewed_at) VALUES
  ('vedanta',
   'The Nature of the Witness',
   'In Advaita Vedanta, the "sakshi" or witness is the aspect of consciousness that observes thoughts and emotions without being caught by them. When we identify with the witness rather than the content of our mind, we create a quiet inner space from which we can respond rather than react.',
   ARRAY['vedanta', 'mindfulness', 'self-awareness', 'identity'],
   TRUE, 'system', NOW()),

  ('psychology',
   'The Cognitive Distortion of Catastrophising',
   'Catastrophising is a pattern where we assume the worst possible outcome will occur. It amplifies anxiety and can paralyse decision-making. Noticing the pattern and asking "What is the most likely outcome?" is often the first step toward more balanced thinking.',
   ARRAY['anxiety', 'cognitive', 'psychology', 'thinking-patterns'],
   TRUE, 'system', NOW()),

  ('mindfulness',
   'The RAIN Technique for Difficult Emotions',
   'RAIN is a mindfulness practice: Recognise the emotion, Allow it to exist without pushing it away, Investigate what needs lie beneath it, and Nurture yourself with compassion. It turns moments of emotional difficulty into opportunities for self-understanding.',
   ARRAY['mindfulness', 'emotions', 'grief', 'anxiety', 'self-compassion'],
   TRUE, 'system', NOW()),

  ('ayurveda',
   'The Vata-Pacifying Morning Routine',
   'In Ayurveda, Vata imbalance often manifests as anxiety, scattered thoughts, and difficulty grounding. A simple Vata-pacifying morning practice includes waking at a consistent time, warm oil self-massage (abhyanga), a warm breakfast, and 5–10 minutes of slow, deep breathing before engaging with the day.',
   ARRAY['ayurveda', 'routine', 'anxiety', 'grounding', 'morning'],
   TRUE, 'system', NOW())

ON CONFLICT DO NOTHING;
