CREATE TABLE IF NOT EXISTS users (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, email text UNIQUE NOT NULL, password text NOT NULL,
 first_name text NOT NULL, last_name text NOT NULL, age integer CHECK(age BETWEEN 18 AND 120),
 role text NOT NULL DEFAULT 'member' CHECK(role IN ('member','admin')), invites integer NOT NULL DEFAULT 3 CHECK(invites>=0),
 community_limit integer NOT NULL DEFAULT 7 CHECK(community_limit>=0), profile jsonb NOT NULL DEFAULT '{}', photo text,
 created_at timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions(token text PRIMARY KEY, user_id bigint REFERENCES users ON DELETE CASCADE, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS tokens(token text PRIMARY KEY, kind text NOT NULL, email text NOT NULL, user_id bigint REFERENCES users ON DELETE CASCADE, expires timestamptz NOT NULL, attempts integer DEFAULT 0, payload jsonb DEFAULT '{}');
CREATE TABLE IF NOT EXISTS attempts(key text PRIMARY KEY, hits integer NOT NULL, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS friendships(sender bigint REFERENCES users ON DELETE CASCADE, receiver bigint REFERENCES users ON DELETE CASCADE, accepted boolean DEFAULT false, created_at timestamptz DEFAULT now(), PRIMARY KEY(sender,receiver), CHECK(sender<>receiver));
CREATE UNIQUE INDEX IF NOT EXISTS friendship_pair ON friendships(least(sender,receiver),greatest(sender,receiver));
CREATE TABLE IF NOT EXISTS scraps(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, author bigint REFERENCES users ON DELETE CASCADE, recipient bigint REFERENCES users ON DELETE CASCADE, body text NOT NULL, created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS testimonials(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, author bigint REFERENCES users ON DELETE CASCADE, recipient bigint REFERENCES users ON DELETE CASCADE, body text NOT NULL, accepted boolean DEFAULT false, created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS ratings(author bigint REFERENCES users ON DELETE CASCADE, recipient bigint REFERENCES users ON DELETE CASCADE, kind text CHECK(kind IN ('legal','confiavel','sexy')), score integer CHECK(score BETWEEN 1 AND 3), PRIMARY KEY(author,recipient,kind), CHECK(author<>recipient));
CREATE TABLE IF NOT EXISTS communities(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, owner bigint REFERENCES users ON DELETE CASCADE, name text NOT NULL, description text NOT NULL, theme text NOT NULL, photo text, created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS members(community bigint REFERENCES communities ON DELETE CASCADE, user_id bigint REFERENCES users ON DELETE CASCADE, joined_at timestamptz DEFAULT now(), PRIMARY KEY(community,user_id));
CREATE TABLE IF NOT EXISTS bans(community bigint REFERENCES communities ON DELETE CASCADE, user_id bigint REFERENCES users ON DELETE CASCADE, PRIMARY KEY(community,user_id));
CREATE TABLE IF NOT EXISTS topics(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, community bigint REFERENCES communities ON DELETE CASCADE, author bigint REFERENCES users ON DELETE CASCADE, title text NOT NULL, created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS posts(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, topic bigint REFERENCES topics ON DELETE CASCADE, author bigint REFERENCES users ON DELETE CASCADE, body text NOT NULL, created_at timestamptz DEFAULT now());
CREATE INDEX IF NOT EXISTS scraps_recipient ON scraps(recipient,created_at DESC);
CREATE INDEX IF NOT EXISTS testimonials_recipient ON testimonials(recipient,created_at DESC);
CREATE INDEX IF NOT EXISTS posts_topic ON posts(topic,created_at,id);
CREATE INDEX IF NOT EXISTS members_user ON members(user_id);

-- v0.2: per-item notification read state, safe on existing databases
ALTER TABLE friendships ADD COLUMN IF NOT EXISTS seen_at timestamptz;
ALTER TABLE testimonials ADD COLUMN IF NOT EXISTS seen_at timestamptz;
ALTER TABLE scraps ADD COLUMN IF NOT EXISTS seen_at timestamptz;
CREATE INDEX IF NOT EXISTS unread_friendships ON friendships(receiver) WHERE NOT accepted AND seen_at IS NULL;
CREATE INDEX IF NOT EXISTS unread_testimonials ON testimonials(recipient) WHERE NOT accepted AND seen_at IS NULL;
CREATE INDEX IF NOT EXISTS unread_scraps ON scraps(recipient) WHERE seen_at IS NULL;

ALTER TABLE communities ADD COLUMN IF NOT EXISTS approval_required boolean NOT NULL DEFAULT false;
ALTER TABLE communities ADD COLUMN IF NOT EXISTS forum_hidden boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS community_requests(community bigint REFERENCES communities ON DELETE CASCADE,user_id bigint REFERENCES users ON DELETE CASCADE,created_at timestamptz DEFAULT now(),seen_at timestamptz,PRIMARY KEY(community,user_id));
CREATE INDEX IF NOT EXISTS community_requests_user ON community_requests(user_id);
