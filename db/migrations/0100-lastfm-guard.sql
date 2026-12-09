-- v0.10.0: global operational guard; collective features default OFF.
ALTER TABLE integrations ADD COLUMN IF NOT EXISTS home_consent_at timestamptz;
CREATE TABLE IF NOT EXISTS lastfm_control (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT true,
 home_enabled boolean NOT NULL DEFAULT false,
 affinity_enabled boolean NOT NULL DEFAULT false,
 minute_limit integer NOT NULL DEFAULT 30 CHECK(minute_limit BETWEEN 1 AND 30),
 daily_limit integer NOT NULL DEFAULT 2000 CHECK(daily_limit BETWEEN 1 AND 2000),
 minute_bucket timestamptz NOT NULL DEFAULT date_trunc('minute',now()),
 minute_used integer NOT NULL DEFAULT 0,
 day_bucket date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
 day_used integer NOT NULL DEFAULT 0,
 failures integer NOT NULL DEFAULT 0,
 pause_until timestamptz,
 suspended boolean NOT NULL DEFAULT false,
 lease_id uuid,
 lease_until timestamptz,
 last_error text,
 updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO lastfm_control(singleton) VALUES(true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS lastfm_metrics (
 day date PRIMARY KEY DEFAULT (now() AT TIME ZONE 'UTC')::date,
 external_calls integer NOT NULL DEFAULT 0,
 cache_hits integer NOT NULL DEFAULT 0,
 cache_misses integer NOT NULL DEFAULT 0,
 cache_skipped integer NOT NULL DEFAULT 0,
 blocked integer NOT NULL DEFAULT 0,
 errors integer NOT NULL DEFAULT 0,
 rate_errors integer NOT NULL DEFAULT 0,
 deduplicated integer NOT NULL DEFAULT 0
);
