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
