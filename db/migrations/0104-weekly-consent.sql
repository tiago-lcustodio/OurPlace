-- Separate weekly consent; no existing consent is transferred.
ALTER TABLE integrations ADD COLUMN IF NOT EXISTS weekly_consent_at timestamptz;
