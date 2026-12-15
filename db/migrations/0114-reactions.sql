-- Reações qualitativas, sem contadores públicos.
ALTER TABLE event_posts ADD COLUMN IF NOT EXISTS edited_at timestamptz;
ALTER TABLE event_posts ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE event_posts ADD COLUMN IF NOT EXISTS deleted_by_moderator boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS scrap_reactions (
  message bigint NOT NULL REFERENCES scraps(id) ON DELETE CASCADE,
  reactor bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reaction text NOT NULL CHECK (reaction IN ('agree','like','laugh','think','surprise','moved','celebrate','support')),
  PRIMARY KEY (message, reactor)
);
CREATE INDEX IF NOT EXISTS scrap_reactions_reactor ON scrap_reactions(reactor);
CREATE TABLE IF NOT EXISTS post_reactions (
  message bigint NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  reactor bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reaction text NOT NULL CHECK (reaction IN ('agree','like','laugh','think','surprise','moved','celebrate','support')),
  PRIMARY KEY (message, reactor)
);
CREATE INDEX IF NOT EXISTS post_reactions_reactor ON post_reactions(reactor);
CREATE TABLE IF NOT EXISTS event_post_reactions (
  message bigint NOT NULL REFERENCES event_posts(id) ON DELETE CASCADE,
  reactor bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reaction text NOT NULL CHECK (reaction IN ('agree','like','laugh','think','surprise','moved','celebrate','support')),
  PRIMARY KEY (message, reactor)
);
CREATE INDEX IF NOT EXISTS event_post_reactions_reactor ON event_post_reactions(reactor);
