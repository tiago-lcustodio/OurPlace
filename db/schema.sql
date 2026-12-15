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

-- v0.3: privacy, photos, polls and moderation
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_private boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS visitors_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS jailed_until timestamptz;
CREATE TABLE IF NOT EXISTS profile_visits(owner bigint REFERENCES users ON DELETE CASCADE,visitor bigint REFERENCES users ON DELETE CASCADE,visited_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(owner,visitor));
CREATE TABLE IF NOT EXISTS album_photos(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,owner bigint REFERENCES users ON DELETE CASCADE,photo text NOT NULL,caption text NOT NULL DEFAULT '',created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS album_owner ON album_photos(owner);
CREATE TABLE IF NOT EXISTS polls(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,community bigint REFERENCES communities ON DELETE CASCADE,author bigint REFERENCES users ON DELETE CASCADE,question text NOT NULL,options jsonb NOT NULL,closes_at timestamptz NOT NULL,visibility text NOT NULL CHECK(visibility IN ('always','voted','closed')),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS poll_votes(poll bigint REFERENCES polls ON DELETE CASCADE,voter bigint REFERENCES users ON DELETE CASCADE,choice integer NOT NULL CHECK(choice BETWEEN 0 AND 4),PRIMARY KEY(poll,voter));
CREATE TABLE IF NOT EXISTS profile_reports(reporter bigint REFERENCES users ON DELETE CASCADE,target bigint REFERENCES users ON DELETE CASCADE,reason text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(reporter,target),CHECK(reporter<>target));
CREATE TABLE IF NOT EXISTS jail_log(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,target bigint REFERENCES users ON DELETE CASCADE,actor bigint REFERENCES users ON DELETE SET NULL,action text NOT NULL,reason text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS polls_community ON polls(community);

-- v0.4 private alpha
ALTER TABLE users ADD COLUMN IF NOT EXISTS scraps_private boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS sensitive_private boolean NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS welcome_seen boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;
CREATE TABLE IF NOT EXISTS user_blocks(owner bigint REFERENCES users ON DELETE CASCADE,target bigint REFERENCES users ON DELETE CASCADE,PRIMARY KEY(owner,target),CHECK(owner<>target));
CREATE TABLE IF NOT EXISTS moderation_config(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),threshold integer NOT NULL DEFAULT 3 CHECK(threshold BETWEEN 2 AND 50));
INSERT INTO moderation_config(singleton) VALUES(true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS report_archive(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,reporter bigint REFERENCES users ON DELETE SET NULL,target bigint REFERENCES users ON DELETE CASCADE,reason text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS appeals(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,owner bigint REFERENCES users ON DELETE CASCADE,body text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),resolved boolean NOT NULL DEFAULT false);
CREATE INDEX IF NOT EXISTS report_archive_target ON report_archive(target,created_at DESC);

-- v0.4.1 invitations and optional notifications
ALTER TABLE users ADD COLUMN IF NOT EXISTS mail_friend boolean NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mail_scrap boolean NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mail_testimonial boolean NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS unsubscribe_key text;
CREATE UNIQUE INDEX IF NOT EXISTS users_unsubscribe_key ON users(unsubscribe_key);
CREATE TABLE IF NOT EXISTS invite_history(token_hash text PRIMARY KEY,inviter bigint REFERENCES users ON DELETE CASCADE,kind text NOT NULL CHECK(kind IN ('email','link')),email text,created_at timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL,status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','used','cancelled')),redeemed_at timestamptz);
INSERT INTO invite_history(token_hash,inviter,kind,email,expires_at) SELECT token,user_id,'email',email,expires FROM tokens WHERE kind='invite' AND user_id IS NOT NULL ON CONFLICT DO NOTHING;
CREATE INDEX IF NOT EXISTS invite_history_owner ON invite_history(inviter,created_at DESC);

-- v0.5: historical recognition and social memory (no points or rankings)
ALTER TABLE users ADD COLUMN IF NOT EXISTS member_number bigint;
CREATE SEQUENCE IF NOT EXISTS member_number_seq;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM users WHERE member_number IS NULL) THEN
  PERFORM setval('member_number_seq',greatest(coalesce((SELECT max(member_number) FROM users),0),(SELECT last_value FROM member_number_seq)),true);
  WITH numbered AS (SELECT id,row_number() OVER(ORDER BY created_at,id) AS n FROM users WHERE member_number IS NULL), baseline AS (SELECT coalesce(max(member_number),0) AS n FROM users)
  UPDATE users u SET member_number=b.n+x.n FROM numbered x CROSS JOIN baseline b WHERE u.id=x.id;
 END IF;
 PERFORM setval('member_number_seq',greatest(coalesce((SELECT max(member_number) FROM users),0),(SELECT last_value FROM member_number_seq)),true);
END $$;
ALTER TABLE users ALTER COLUMN member_number SET DEFAULT nextval('member_number_seq');
ALTER TABLE users ALTER COLUMN member_number SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_member_number ON users(member_number);
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_theme text NOT NULL DEFAULT 'classic';
ALTER TABLE users ADD COLUMN IF NOT EXISTS featured_badges jsonb;
ALTER TABLE users ADD COLUMN IF NOT EXISTS guestbook_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE friendships ADD COLUMN IF NOT EXISTS accepted_at timestamptz;
CREATE TABLE IF NOT EXISTS honorary_badges(owner bigint REFERENCES users ON DELETE CASCADE,kind text CHECK(kind IN ('colaborador','embaixador')),PRIMARY KEY(owner,kind));
CREATE TABLE IF NOT EXISTS heritage_config(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),first_generation_open boolean NOT NULL DEFAULT true);
INSERT INTO heritage_config(singleton) VALUES(true) ON CONFLICT DO NOTHING;
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_generation boolean;
UPDATE users SET first_generation=(SELECT first_generation_open FROM heritage_config WHERE singleton) WHERE first_generation IS NULL;
CREATE OR REPLACE FUNCTION heritage_new_member() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.first_generation=coalesce(NEW.first_generation,(SELECT first_generation_open FROM heritage_config WHERE singleton)); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS heritage_new_member_trigger ON users;
CREATE TRIGGER heritage_new_member_trigger BEFORE INSERT ON users FOR EACH ROW EXECUTE FUNCTION heritage_new_member();
CREATE TABLE IF NOT EXISTS community_sisters(community bigint REFERENCES communities ON DELETE CASCADE,sister bigint REFERENCES communities ON DELETE CASCADE,PRIMARY KEY(community,sister),CHECK(community<>sister));
CREATE TABLE IF NOT EXISTS guestbook(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,owner bigint REFERENCES users ON DELETE CASCADE,author bigint REFERENCES users ON DELETE CASCADE,body text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS time_capsules(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,owner bigint REFERENCES users ON DELETE CASCADE,body text NOT NULL,opens_at timestamptz NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS social_events(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,owner bigint REFERENCES users ON DELETE CASCADE,community bigint REFERENCES communities ON DELETE CASCADE,title text NOT NULL,description text NOT NULL,location text NOT NULL DEFAULT '',starts_at timestamptz NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS event_guests(event bigint REFERENCES social_events ON DELETE CASCADE,user_id bigint REFERENCES users ON DELETE CASCADE,PRIMARY KEY(event,user_id));
CREATE TABLE IF NOT EXISTS social_cards(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,sender bigint REFERENCES users ON DELETE CASCADE,recipient bigint REFERENCES users ON DELETE CASCADE,kind text NOT NULL CHECK(kind IN ('birthday','thanks','friendship')),body text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS weekly_questions(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,question text NOT NULL,starts_on date NOT NULL UNIQUE,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS weekly_answers(question bigint REFERENCES weekly_questions ON DELETE CASCADE,author bigint REFERENCES users ON DELETE CASCADE,body text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(question,author));
CREATE TABLE IF NOT EXISTS heritage_history(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,day date NOT NULL,title text NOT NULL,body text NOT NULL,UNIQUE(day,title));
INSERT INTO heritage_history(day,title,body) VALUES('2026-12-06','O nascimento do OurPlace','Primeiro lançamento privado da rede, inspirada nas comunidades da internet clássica.') ON CONFLICT DO NOTHING;
ALTER TABLE communities ADD COLUMN IF NOT EXISTS commemorative boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS guestbook_owner ON guestbook(owner,created_at DESC);
CREATE INDEX IF NOT EXISTS capsules_owner ON time_capsules(owner);
CREATE INDEX IF NOT EXISTS events_owner ON social_events(owner,starts_at);
CREATE INDEX IF NOT EXISTS cards_recipient ON social_cards(recipient,created_at DESC);

ALTER TABLE social_events ADD COLUMN IF NOT EXISTS photo text;
CREATE TABLE IF NOT EXISTS event_posts(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,event bigint NOT NULL REFERENCES social_events ON DELETE CASCADE,author bigint NOT NULL REFERENCES users ON DELETE CASCADE,body text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS event_posts_order ON event_posts(event,created_at,id);

ALTER TABLE users ADD COLUMN IF NOT EXISTS release_notice boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS lab_opt_in boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS institution_posts(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,space text NOT NULL CHECK(space IN ('council','lab','gazette')),author bigint NOT NULL REFERENCES users ON DELETE CASCADE,body text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS release_announcements(version text PRIMARY KEY,title text NOT NULL,body text NOT NULL,published_at timestamptz NOT NULL DEFAULT now());

ALTER TABLE users ADD COLUMN IF NOT EXISTS mail_release boolean NOT NULL DEFAULT true;
UPDATE users SET mail_release=false WHERE NOT mail_friend AND NOT mail_scrap AND NOT mail_testimonial AND NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='mail_release_migrated');
ALTER TABLE users ADD COLUMN IF NOT EXISTS mail_release_migrated boolean NOT NULL DEFAULT true;
CREATE TABLE IF NOT EXISTS release_deliveries(version text NOT NULL,recipient bigint NOT NULL REFERENCES users ON DELETE CASCADE,state text NOT NULL DEFAULT 'claimed',created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(version,recipient));

-- v0.6 stabilization: operational counters only, no report contents
CREATE TABLE IF NOT EXISTS operational_counts(day date NOT NULL DEFAULT current_date,kind text NOT NULL,count bigint NOT NULL DEFAULT 0,PRIMARY KEY(day,kind));
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions(expires);
CREATE INDEX IF NOT EXISTS tokens_expires ON tokens(expires);
CREATE INDEX IF NOT EXISTS attempts_expires ON attempts(expires);

-- v0.6.1: optional message attachments (existing rows remain unchanged)
ALTER TABLE scraps ADD COLUMN IF NOT EXISTS attachment text;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS attachment text;

-- v0.6.1: message edit metadata and contextual forum deletion
ALTER TABLE scraps ADD COLUMN IF NOT EXISTS edited_at timestamptz;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS edited_at timestamptz;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS deleted_by_moderator boolean NOT NULL DEFAULT false;

-- Administrative invitation campaigns, no plaintext invitation secrets stored.
CREATE TABLE IF NOT EXISTS invite_batches(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,owner bigint NOT NULL REFERENCES users ON DELETE CASCADE,label text NOT NULL,mode text NOT NULL CHECK(mode IN ('email','link')),subject text NOT NULL,message text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS invite_batch_items(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,batch bigint NOT NULL REFERENCES invite_batches ON DELETE CASCADE,name text NOT NULL DEFAULT '',email text NOT NULL DEFAULT '',delivery text NOT NULL DEFAULT 'ready' CHECK(delivery IN ('ready','sending','sent','failed','generated')),token_hash text REFERENCES invite_history(token_hash) ON DELETE SET NULL);
CREATE INDEX IF NOT EXISTS invite_batch_items_batch ON invite_batch_items(batch,id);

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

-- v0.10.0: global operational guard; collective features default OFF.
ALTER TABLE integrations ADD COLUMN IF NOT EXISTS home_consent_at timestamptz;
ALTER TABLE integrations ADD COLUMN IF NOT EXISTS weekly_consent_at timestamptz;
ALTER TABLE integrations ADD COLUMN IF NOT EXISTS weekly_detail_consent_at timestamptz;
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

-- Historical milestones
CREATE TABLE IF NOT EXISTS historical_milestones (
 scope text NOT NULL CHECK(scope IN ('members','friendships','communities','community')),
 subject bigint NOT NULL DEFAULT 0,
 threshold integer NOT NULL CHECK(threshold>0),
 reached_at timestamptz NOT NULL DEFAULT now(),
 observed boolean NOT NULL DEFAULT false,
 PRIMARY KEY(scope,subject,threshold)
);
-- Only aggregate facts survive; community-specific records disappear with the community.
CREATE OR REPLACE FUNCTION ourplace_record_milestones() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE n bigint; cid bigint; k text; thresholds integer[];
BEGIN
 IF TG_TABLE_NAME='members' THEN
  cid=NEW.community; k='community'; thresholds=ARRAY[5,10,20,50,100,200,500,1000];
  PERFORM pg_advisory_xact_lock(91009, hashtext(cid::text));
  SELECT count(*) INTO n FROM members WHERE community=cid;
 ELSIF TG_TABLE_NAME='users' THEN
  cid=0; k='members'; thresholds=ARRAY[7,10,25,50,100,250,500,1000];
  PERFORM pg_advisory_xact_lock(91010,1);
  SELECT count(*) INTO n FROM users;
 ELSIF TG_TABLE_NAME='communities' THEN
  cid=0; k='communities'; thresholds=ARRAY[10,25,50,100,250,500];
  PERFORM pg_advisory_xact_lock(91010,2);
  SELECT count(*) INTO n FROM communities;
 ELSE
  IF NOT NEW.accepted THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' THEN IF OLD.accepted THEN RETURN NEW; END IF; END IF;
  cid=0; k='friendships'; thresholds=ARRAY[10,50,100,250,500,1000];
  PERFORM pg_advisory_xact_lock(91010,3);
  SELECT count(DISTINCT (least(sender,receiver),greatest(sender,receiver))) INTO n FROM friendships WHERE accepted;
 END IF;
 INSERT INTO historical_milestones(scope,subject,threshold)
 SELECT k,cid,t FROM unnest(thresholds) AS t WHERE t<=n ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION ourplace_remove_community_milestones() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN DELETE FROM historical_milestones WHERE scope='community' AND subject=OLD.id; RETURN OLD; END $$;
DROP TRIGGER IF EXISTS ourplace_history_users ON users;
CREATE TRIGGER ourplace_history_users AFTER INSERT ON users FOR EACH ROW EXECUTE FUNCTION ourplace_record_milestones();
DROP TRIGGER IF EXISTS ourplace_history_communities ON communities;
CREATE TRIGGER ourplace_history_communities AFTER INSERT ON communities FOR EACH ROW EXECUTE FUNCTION ourplace_record_milestones();
DROP TRIGGER IF EXISTS ourplace_history_friends ON friendships;
CREATE TRIGGER ourplace_history_friends AFTER INSERT OR UPDATE OF accepted ON friendships FOR EACH ROW EXECUTE FUNCTION ourplace_record_milestones();
DROP TRIGGER IF EXISTS ourplace_history_members ON members;
CREATE TRIGGER ourplace_history_members AFTER INSERT ON members FOR EACH ROW EXECUTE FUNCTION ourplace_record_milestones();
DROP TRIGGER IF EXISTS ourplace_history_community_delete ON communities;
CREATE TRIGGER ourplace_history_community_delete AFTER DELETE ON communities FOR EACH ROW EXECUTE FUNCTION ourplace_remove_community_milestones();
-- Existing snapshots prove thresholds were reached, not when they were first reached.
INSERT INTO historical_milestones(scope,subject,threshold,observed)
SELECT 'members',0,t,true FROM unnest(ARRAY[7,10,25,50,100,250,500,1000]) t WHERE t<=(SELECT count(*) FROM users)
UNION ALL SELECT 'communities',0,t,true FROM unnest(ARRAY[10,25,50,100,250,500]) t WHERE t<=(SELECT count(*) FROM communities)
UNION ALL SELECT 'friendships',0,t,true FROM unnest(ARRAY[10,50,100,250,500,1000]) t WHERE t<=(SELECT count(DISTINCT (least(sender,receiver),greatest(sender,receiver))) FROM friendships WHERE accepted)
UNION ALL SELECT 'community',c.id,t,true FROM communities c JOIN (SELECT community,count(*) n FROM members GROUP BY community) m ON m.community=c.id CROSS JOIN unnest(ARRAY[5,10,20,50,100,200,500,1000]) t WHERE t<=m.n
ON CONFLICT DO NOTHING;

-- v0.10.11: reconstruct historical milestone dates without replacing observation timestamps.
-- Reconstruct only pre-existing observed milestones, using surviving rows as of observation.
-- Preserve the original observation timestamp and do not modify automatic milestones.
ALTER TABLE historical_milestones ADD COLUMN IF NOT EXISTS reconstructed_at timestamptz;
WITH candidates AS (
 SELECT h.scope,h.subject,h.threshold,
 CASE h.scope
 WHEN 'members' THEN (SELECT u.created_at FROM users u WHERE u.created_at<=h.reached_at ORDER BY u.created_at,u.id OFFSET (h.threshold-1) LIMIT 1)
 WHEN 'communities' THEN (SELECT c.created_at FROM communities c WHERE c.created_at<=h.reached_at ORDER BY c.created_at,c.id OFFSET (h.threshold-1) LIMIT 1)
 WHEN 'friendships' THEN (SELECT a.accepted_at FROM (
  SELECT least(f.sender,f.receiver) AS a,greatest(f.sender,f.receiver) AS b,min(f.accepted_at) AS accepted_at
  FROM friendships f WHERE f.accepted AND f.accepted_at IS NOT NULL AND f.accepted_at<=h.reached_at
  GROUP BY least(f.sender,f.receiver),greatest(f.sender,f.receiver)
 ) a ORDER BY a.accepted_at,a.a,a.b OFFSET (h.threshold-1) LIMIT 1)
 WHEN 'community' THEN (SELECT m.joined_at FROM members m WHERE m.community=h.subject AND m.joined_at<=h.reached_at ORDER BY m.joined_at,m.user_id OFFSET (h.threshold-1) LIMIT 1)
 END AS candidate
 FROM historical_milestones h WHERE h.observed AND h.reconstructed_at IS NULL
)
UPDATE historical_milestones h SET reconstructed_at=c.candidate
FROM candidates c WHERE h.scope=c.scope AND h.subject=c.subject AND h.threshold=c.threshold
 AND h.observed AND h.reconstructed_at IS NULL AND c.candidate IS NOT NULL AND c.candidate<=h.reached_at;

-- Social milestones only; no individual identifiers are recorded.
ALTER TABLE historical_milestones DROP CONSTRAINT IF EXISTS historical_milestones_scope_check;
ALTER TABLE historical_milestones ADD CONSTRAINT historical_milestones_scope_check CHECK(scope IN ('members','friendships','communities','community','vitrolas','events'));
CREATE OR REPLACE FUNCTION ourplace_record_milestones() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE n bigint; cid bigint; k text; thresholds integer[];
BEGIN
 IF TG_TABLE_NAME='members' THEN
  cid=NEW.community; k='community'; thresholds=ARRAY[5,10,20,50,100,200,500,1000];
  PERFORM pg_advisory_xact_lock(91009, hashtext(cid::text));
  SELECT count(*) INTO n FROM members WHERE community=cid;
 ELSIF TG_TABLE_NAME='users' THEN
  cid=0; k='members'; thresholds=ARRAY[7,10,25,50,100,250,500,1000];
  PERFORM pg_advisory_xact_lock(91010,1);
  SELECT count(*) INTO n FROM users;
 ELSIF TG_TABLE_NAME='communities' THEN
  cid=0; k='communities'; thresholds=ARRAY[1,5,10,25,50,100,250,500];
  PERFORM pg_advisory_xact_lock(91010,2);
  SELECT count(*) INTO n FROM communities;
 ELSIF TG_TABLE_NAME='integrations' THEN
  IF NEW.provider<>'lastfm' THEN RETURN NEW; END IF;
  cid=0; k='vitrolas'; thresholds=ARRAY[1,5,10,20,50,100];
  PERFORM pg_advisory_xact_lock(91010,4);
  SELECT count(*) INTO n FROM integrations WHERE provider='lastfm';
 ELSIF TG_TABLE_NAME='social_events' THEN
  cid=0; k='events'; thresholds=ARRAY[1,5,10,25,50];
  PERFORM pg_advisory_xact_lock(91010,5);
  SELECT count(*) INTO n FROM social_events;
 ELSE
  IF NOT NEW.accepted THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' THEN IF OLD.accepted THEN RETURN NEW; END IF; END IF;
  cid=0; k='friendships'; thresholds=ARRAY[1,10,50,100,250,500,1000];
  PERFORM pg_advisory_xact_lock(91010,3);
  SELECT count(DISTINCT (least(sender,receiver),greatest(sender,receiver))) INTO n FROM friendships WHERE accepted;
 END IF;
 INSERT INTO historical_milestones(scope,subject,threshold)
 SELECT k,cid,t FROM unnest(thresholds) AS t WHERE t<=n ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS ourplace_history_vitrolas ON integrations;
CREATE TRIGGER ourplace_history_vitrolas AFTER INSERT ON integrations FOR EACH ROW EXECUTE FUNCTION ourplace_record_milestones();
DROP TRIGGER IF EXISTS ourplace_history_events ON social_events;
CREATE TRIGGER ourplace_history_events AFTER INSERT ON social_events FOR EACH ROW EXECUTE FUNCTION ourplace_record_milestones();
-- Backfill only thresholds supported by current records. Preserve previously recorded milestones.
INSERT INTO historical_milestones(scope,subject,threshold,observed)
SELECT 'communities',0,t,true FROM unnest(ARRAY[1,5]) t WHERE t<=(SELECT count(*) FROM communities)
UNION ALL SELECT 'friendships',0,1,true WHERE (SELECT count(*) FROM friendships WHERE accepted)>=1
UNION ALL SELECT 'vitrolas',0,t,true FROM unnest(ARRAY[1,5,10,20,50,100]) t WHERE t<=(SELECT count(*) FROM integrations WHERE provider='lastfm')
UNION ALL SELECT 'events',0,t,true FROM unnest(ARRAY[1,5,10,25,50]) t WHERE t<=(SELECT count(*) FROM social_events)
ON CONFLICT DO NOTHING;
-- Reconstruct only pre-existing observed milestones, using surviving rows as of observation.
-- Preserve the original observation timestamp and do not modify automatic milestones.
ALTER TABLE historical_milestones ADD COLUMN IF NOT EXISTS reconstructed_at timestamptz;
WITH candidates AS (
 SELECT h.scope,h.subject,h.threshold,
 CASE h.scope
 WHEN 'members' THEN (SELECT u.created_at FROM users u WHERE u.created_at<=h.reached_at ORDER BY u.created_at,u.id OFFSET (h.threshold-1) LIMIT 1)
 WHEN 'communities' THEN (SELECT c.created_at FROM communities c WHERE c.created_at<=h.reached_at ORDER BY c.created_at,c.id OFFSET (h.threshold-1) LIMIT 1)
 WHEN 'friendships' THEN (SELECT a.accepted_at FROM (
  SELECT least(f.sender,f.receiver) AS a,greatest(f.sender,f.receiver) AS b,min(f.accepted_at) AS accepted_at
  FROM friendships f WHERE f.accepted AND f.accepted_at IS NOT NULL AND f.accepted_at<=h.reached_at
  GROUP BY least(f.sender,f.receiver),greatest(f.sender,f.receiver)
 ) a ORDER BY a.accepted_at,a.a,a.b OFFSET (h.threshold-1) LIMIT 1)
 WHEN 'vitrolas' THEN (SELECT i.linked_at FROM integrations i WHERE i.provider='lastfm' AND i.linked_at<=h.reached_at ORDER BY i.linked_at,i.owner OFFSET (h.threshold-1) LIMIT 1)
 WHEN 'events' THEN (SELECT e.created_at FROM social_events e WHERE e.created_at<=h.reached_at ORDER BY e.created_at,e.id OFFSET (h.threshold-1) LIMIT 1)
 WHEN 'community' THEN (SELECT m.joined_at FROM members m WHERE m.community=h.subject AND m.joined_at<=h.reached_at ORDER BY m.joined_at,m.user_id OFFSET (h.threshold-1) LIMIT 1)
 END AS candidate
 FROM historical_milestones h WHERE h.observed AND h.reconstructed_at IS NULL
)
UPDATE historical_milestones h SET reconstructed_at=c.candidate
FROM candidates c WHERE h.scope=c.scope AND h.subject=c.subject AND h.threshold=c.threshold
 AND h.observed AND h.reconstructed_at IS NULL AND c.candidate IS NOT NULL AND c.candidate<=h.reached_at;

-- Version marker is committed atomically with the migration.
CREATE TABLE IF NOT EXISTS social_history_schema (singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton));
INSERT INTO social_history_schema(singleton) VALUES(true) ON CONFLICT DO NOTHING;

-- Celebrate the first steps without storing any member identity.
CREATE OR REPLACE FUNCTION ourplace_record_milestones() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE n bigint; cid bigint; k text; thresholds integer[];
BEGIN
 IF TG_TABLE_NAME='members' THEN
  cid=NEW.community; k='community'; thresholds=ARRAY[5,10,20,50,100,200,500,1000];
  PERFORM pg_advisory_xact_lock(91009, hashtext(cid::text));
  SELECT count(*) INTO n FROM members WHERE community=cid;
 ELSIF TG_TABLE_NAME='users' THEN
  cid=0; k='members'; thresholds=ARRAY[2,5,7,10,25,50,100,250,500,1000];
  PERFORM pg_advisory_xact_lock(91010,1);
  SELECT count(*) INTO n FROM users;
 ELSIF TG_TABLE_NAME='communities' THEN
  cid=0; k='communities'; thresholds=ARRAY[1,5,10,25,50,100,250,500];
  PERFORM pg_advisory_xact_lock(91010,2);
  SELECT count(*) INTO n FROM communities;
 ELSIF TG_TABLE_NAME='integrations' THEN
  IF NEW.provider<>'lastfm' THEN RETURN NEW; END IF;
  cid=0; k='vitrolas'; thresholds=ARRAY[1,5,10,20,50,100];
  PERFORM pg_advisory_xact_lock(91010,4);
  SELECT count(*) INTO n FROM integrations WHERE provider='lastfm';
 ELSIF TG_TABLE_NAME='social_events' THEN
  cid=0; k='events'; thresholds=ARRAY[1,5,10,25,50];
  PERFORM pg_advisory_xact_lock(91010,5);
  SELECT count(*) INTO n FROM social_events;
 ELSE
  IF NOT NEW.accepted THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' THEN IF OLD.accepted THEN RETURN NEW; END IF; END IF;
  cid=0; k='friendships'; thresholds=ARRAY[1,10,50,100,250,500,1000];
  PERFORM pg_advisory_xact_lock(91010,3);
  SELECT count(DISTINCT (least(sender,receiver),greatest(sender,receiver))) INTO n FROM friendships WHERE accepted;
 END IF;
 INSERT INTO historical_milestones(scope,subject,threshold)
 SELECT k,cid,t FROM unnest(thresholds) AS t WHERE t<=n ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;


INSERT INTO historical_milestones(scope,subject,threshold,observed,reconstructed_at)
SELECT 'members',0,t,true,(SELECT u.created_at FROM users u WHERE u.created_at<=now() ORDER BY u.created_at,u.id OFFSET (t-1) LIMIT 1)
FROM unnest(ARRAY[2,5]) AS t
WHERE t<=(SELECT count(*) FROM users)
ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS early_members_history_schema (singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton));
INSERT INTO early_members_history_schema(singleton) VALUES(true) ON CONFLICT DO NOTHING;

ALTER TABLE integrations ADD COLUMN IF NOT EXISTS recent_home_consent_at timestamptz;

CREATE TABLE IF NOT EXISTS admin_quota_readings (id text PRIMARY KEY, used double precision NOT NULL CHECK(used>=0), quota_limit double precision NOT NULL CHECK(quota_limit>0), reset_at timestamptz, observed_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE IF NOT EXISTS admin_quota_history (id text NOT NULL, day date NOT NULL, source text NOT NULL, used double precision NOT NULL CHECK(used>=0), quota_limit double precision, reset_at timestamptz, observed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(id,day,source));

ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_version text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS banned_at timestamptz;
ALTER TABLE report_archive ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'outros';
ALTER TABLE report_archive ADD COLUMN IF NOT EXISTS review_state text NOT NULL DEFAULT 'pending';
ALTER TABLE report_archive ADD COLUMN IF NOT EXISTS review_reason text;
ALTER TABLE appeals ADD COLUMN IF NOT EXISTS decision_reason text;
CREATE TABLE IF NOT EXISTS terms_acceptances (owner bigint REFERENCES users ON DELETE CASCADE, version text NOT NULL, accepted_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner,version));
CREATE TABLE IF NOT EXISTS governance_schema (singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton));
INSERT INTO governance_schema VALUES(true) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS frequency_config(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),started_at timestamptz NOT NULL DEFAULT now(), secret text NOT NULL);
CREATE TABLE IF NOT EXISTS frequency_days(day date NOT NULL,member_key text NOT NULL,source text NOT NULL CHECK(source IN ('direct','reconstructed')),PRIMARY KEY(day,member_key));
CREATE TABLE IF NOT EXISTS frequency_daily_totals(day date PRIMARY KEY,visitors integer NOT NULL,source text NOT NULL CHECK(source IN ('direct','reconstructed')));
CREATE TABLE IF NOT EXISTS frequency_rollups(day date PRIMARY KEY,weekly integer,monthly integer);

ALTER TABLE weekly_questions ADD COLUMN IF NOT EXISTS suggested_by bigint REFERENCES users ON DELETE SET NULL;
ALTER TABLE weekly_questions ADD COLUMN IF NOT EXISTS community_week date;
ALTER TABLE weekly_questions ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS weekly_community_week_unique ON weekly_questions(community_week) WHERE community_week IS NOT NULL;
CREATE TABLE IF NOT EXISTS weekly_suggestions(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,owner bigint NOT NULL REFERENCES users ON DELETE CASCADE,question text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS weekly_suggestions_order ON weekly_suggestions(created_at,id);
CREATE INDEX IF NOT EXISTS weekly_suggestions_owner ON weekly_suggestions(owner);

CREATE TABLE IF NOT EXISTS mail_campaigns(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, unique_key text UNIQUE, post_id bigint REFERENCES institution_posts ON DELETE SET NULL, subject text NOT NULL, body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS mail_campaign_deliveries(campaign bigint NOT NULL REFERENCES mail_campaigns ON DELETE CASCADE, recipient bigint NOT NULL REFERENCES users ON DELETE CASCADE, state text NOT NULL DEFAULT 'queued', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), address text, PRIMARY KEY(campaign,recipient));
CREATE TABLE IF NOT EXISTS member_mail_log(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,recipient bigint NOT NULL REFERENCES users ON DELETE CASCADE,subject text NOT NULL,address text NOT NULL,state text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS member_mail_log_created ON member_mail_log(created_at DESC);
CREATE INDEX IF NOT EXISTS mail_campaign_queue ON mail_campaign_deliveries(state,created_at);

ALTER TABLE communities ADD COLUMN IF NOT EXISTS founder bigint REFERENCES users ON DELETE SET NULL;
DO $$ BEGIN IF to_regclass('community_ownership_schema') IS NULL THEN UPDATE communities SET founder=owner WHERE founder IS NULL AND owner IS NOT NULL; END IF; END $$;
CREATE TABLE IF NOT EXISTS community_ownership_offers(community bigint PRIMARY KEY REFERENCES communities ON DELETE CASCADE, sender bigint NOT NULL REFERENCES users ON DELETE CASCADE, recipient bigint NOT NULL REFERENCES users ON DELETE CASCADE, created_at timestamptz NOT NULL DEFAULT now(), CHECK(sender<>recipient));
CREATE TABLE IF NOT EXISTS community_ownership_history(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, community bigint NOT NULL REFERENCES communities ON DELETE CASCADE, kind text NOT NULL CHECK(kind IN ('transfer','abandon','adopt')), previous_owner bigint REFERENCES users ON DELETE SET NULL, next_owner bigint REFERENCES users ON DELETE SET NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS community_ownership_schema(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton));
INSERT INTO community_ownership_schema VALUES(true) ON CONFLICT DO NOTHING;

-- Reações qualitativas (v0.10.36)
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
