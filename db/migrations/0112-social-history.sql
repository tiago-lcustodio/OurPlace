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
