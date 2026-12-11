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
