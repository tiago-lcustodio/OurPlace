-- v0.8.0: optional external account identities; no provider passwords or session keys.
CREATE TABLE IF NOT EXISTS integrations (
 owner bigint NOT NULL REFERENCES users ON DELETE CASCADE,
 provider text NOT NULL,
 external_name text NOT NULL,
 visibility text NOT NULL DEFAULT 'private' CHECK(visibility IN ('private','friends','members')),
 linked_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner,provider)
);
CREATE UNIQUE INDEX IF NOT EXISTS integrations_external_identity ON integrations(provider,lower(external_name));
