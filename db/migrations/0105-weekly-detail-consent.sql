-- Separate permission for five artists and playcounts.
ALTER TABLE integrations ADD COLUMN IF NOT EXISTS weekly_detail_consent_at timestamptz;
