-- v0.9.0: bounded shared Last.fm cache, deleted with integration.
CREATE TABLE IF NOT EXISTS lastfm_cache (
 owner bigint NOT NULL,
 provider text NOT NULL DEFAULT 'lastfm' CHECK(provider='lastfm'),
 section text NOT NULL CHECK(section IN ('recent','artists','albums','tracks')),
 period text NOT NULL CHECK(period IN ('recent','7day','1month','3month','6month','12month','overall')),
 payload jsonb NOT NULL CHECK(octet_length(payload::text)<=16000),
 fetched_at timestamptz NOT NULL,
 expires timestamptz NOT NULL,
 PRIMARY KEY(owner,section,period),
 FOREIGN KEY(owner,provider) REFERENCES integrations(owner,provider) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS lastfm_cache_expiry ON lastfm_cache(expires);
