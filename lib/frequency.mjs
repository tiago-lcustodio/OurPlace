import {createHmac,randomBytes} from 'node:crypto';
export const frequencyDDL="CREATE TABLE IF NOT EXISTS frequency_config(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),started_at timestamptz NOT NULL DEFAULT now(), secret text NOT NULL);\nCREATE TABLE IF NOT EXISTS frequency_days(day date NOT NULL,member_key text NOT NULL,source text NOT NULL CHECK(source IN ('direct','reconstructed')),PRIMARY KEY(day,member_key));\nCREATE TABLE IF NOT EXISTS frequency_daily_totals(day date PRIMARY KEY,visitors integer NOT NULL,source text NOT NULL CHECK(source IN ('direct','reconstructed')));\nCREATE TABLE IF NOT EXISTS frequency_rollups(day date PRIMARY KEY,weekly integer,monthly integer);";
const today="(now() AT TIME ZONE 'America/Sao_Paulo')::date";
export const memberKey=(uid,secret)=>createHmac('sha256',secret).update('ourplace-frequency-v1:'+String(uid)).digest('hex');
export function frequencySecret(env){return env.DATABASE_URL||null}
export function frequencyEnabled(env){return env.OURPLACE_ENV==='production'&&env.NETLIFY_DEV!=='true'&&!!frequencySecret(env)}
export const historicalEvents="SELECT id AS uid, (created_at) AS stamp FROM users WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT user_id AS uid, (expires-interval '7 days') AS stamp FROM sessions WHERE (expires-interval '7 days')>=now()-interval '90 days'\n UNION ALL SELECT visitor AS uid, (visited_at) AS stamp FROM profile_visits WHERE (visited_at)>=now()-interval '90 days'\n UNION ALL SELECT author AS uid, (created_at) AS stamp FROM scraps WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT author AS uid, (created_at) AS stamp FROM testimonials WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT sender AS uid, (created_at) AS stamp FROM friendships WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT owner AS uid, (created_at) AS stamp FROM communities WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT user_id AS uid, (joined_at) AS stamp FROM members WHERE (joined_at)>=now()-interval '90 days'\n UNION ALL SELECT author AS uid, (created_at) AS stamp FROM topics WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT author AS uid, (created_at) AS stamp FROM posts WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT author AS uid, (created_at) AS stamp FROM polls WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT owner AS uid, (created_at) AS stamp FROM album_photos WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT owner AS uid, (created_at) AS stamp FROM social_events WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT author AS uid, (created_at) AS stamp FROM event_posts WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT author AS uid, (created_at) AS stamp FROM guestbook WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT sender AS uid, (created_at) AS stamp FROM social_cards WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT author AS uid, (created_at) AS stamp FROM weekly_answers WHERE (created_at)>=now()-interval '90 days'\n UNION ALL SELECT author AS uid, (created_at) AS stamp FROM institution_posts WHERE (created_at)>=now()-interval '90 days'";
let ready;
export async function ensureFrequency(tx){
 if(!ready)ready=tx(async run=>{
 await run('SELECT pg_advisory_xact_lock(91212,2)');
 for(const sql of frequencyDDL.split(';').map(s=>s.trim()).filter(Boolean))await run(sql);
 const [started]=await run('INSERT INTO frequency_config(singleton,secret) VALUES(true,$1) ON CONFLICT DO NOTHING RETURNING started_at,secret',[randomBytes(32).toString('hex')]);
 if(!started)return (await run('SELECT secret FROM frequency_config WHERE singleton'))[0].secret;
 const secret=started.secret;
 const rows=await run("SELECT DISTINCT e.uid,(e.stamp AT TIME ZONE 'America/Sao_Paulo')::date::text AS day FROM ("+historicalEvents+") e JOIN users u ON u.id=e.uid WHERE e.stamp<$1 AND e.stamp>=u.created_at AND e.stamp IS NOT NULL",[started.started_at]);
 for(const r of rows)await run("INSERT INTO frequency_days(day,member_key,source) VALUES($1,$2,'reconstructed') ON CONFLICT DO NOTHING",[r.day,memberKey(r.uid,secret)]);
 await run("INSERT INTO frequency_daily_totals(day,visitors,source) SELECT day,count(*)::int,'reconstructed' FROM frequency_days GROUP BY day ON CONFLICT DO NOTHING");
 return secret;
 }).catch(e=>{ready=null;throw e});
 return ready;
}
export async function recordFrequency(q,uid,secret){
 await q("INSERT INTO frequency_days(day,member_key,source) VALUES("+today+",$1,'direct') ON CONFLICT(day,member_key) DO UPDATE SET source='direct' WHERE frequency_days.source='reconstructed'",[memberKey(uid,secret)]);
}
export async function eraseFrequency(run,uid,secret){if(secret)await run('DELETE FROM frequency_days WHERE member_key=$1',[memberKey(uid,secret)])}
export const frequencySummarySQL="WITH active AS (SELECT member_key,count(*)::int AS days,count(*) FILTER(WHERE day>="+today+"-6)::int AS week,count(*) FILTER(WHERE day="+today+")::int AS today FROM frequency_days WHERE source='direct' AND day BETWEEN "+today+"-29 AND "+today+" GROUP BY member_key) SELECT count(*)::int AS monthly,count(*) FILTER(WHERE week>0)::int AS weekly,count(*) FILTER(WHERE today>0)::int AS daily,count(*) FILTER(WHERE days>=20)::int AS almost_daily,count(*) FILTER(WHERE days BETWEEN 8 AND 19)::int AS regular,count(*) FILTER(WHERE days BETWEEN 3 AND 7)::int AS occasional,count(*) FILTER(WHERE days BETWEEN 1 AND 2)::int AS sporadic FROM active";
export async function readFrequency(q){
 const [config]=await q("SELECT (started_at AT TIME ZONE 'America/Sao_Paulo')::date::text AS start_day,started_at,"+today+"::text AS today FROM frequency_config WHERE singleton");
 if(!config)return null;
 const [summary]=await q(frequencySummarySQL);
 const daily=await q("WITH dates AS (SELECT generate_series(greatest(least($1::date,(SELECT min(day) FROM frequency_daily_totals)),"+today+"-29),"+today+",interval '1 day')::date AS day), live AS (SELECT day,count(*) FILTER(WHERE source='direct')::int AS direct,count(*)::int AS lower_bound FROM frequency_days WHERE day>="+today+"-29 GROUP BY day) SELECT d.day::text,CASE WHEN d.day>=$1::date THEN coalesce(l.direct,0) ELSE NULL END AS direct,CASE WHEN d.day<=$1::date THEN CASE WHEN h.source='reconstructed' THEN h.visitors END ELSE NULL END AS reconstructed FROM dates d LEFT JOIN live l USING(day) LEFT JOIN frequency_daily_totals h USING(day) ORDER BY d.day",[config.start_day]);
 const rolling=await q("WITH dates AS (SELECT generate_series(greatest($1::date,"+today+"-29),"+today+",interval '1 day')::date AS day) SELECT d.day::text,CASE WHEN d.day-6>=$1::date THEN (SELECT count(DISTINCT member_key)::int FROM frequency_days f WHERE f.source='direct' AND f.day BETWEEN d.day-6 AND d.day) END AS weekly,CASE WHEN d.day-29>=$1::date THEN (SELECT count(DISTINCT member_key)::int FROM frequency_days f WHERE f.source='direct' AND f.day BETWEEN d.day-29 AND d.day) END AS monthly FROM dates d ORDER BY d.day",[config.start_day]);
 const daysObserved=Math.max(1,Math.round((Date.parse(config.today)-Date.parse(config.start_day))/86400000)+1);
 return {startDay:config.start_day,daysObserved,summary,daily,rolling};
}
export async function maintainFrequency(q){
 const [r]=await q("SELECT to_regclass('frequency_days') AS name");if(!r?.name)return;
 await q("INSERT INTO frequency_daily_totals(day,visitors,source) SELECT day,count(*)::int,'direct' FROM frequency_days WHERE source='direct' AND day<"+today+" AND day>(SELECT (started_at AT TIME ZONE 'America/Sao_Paulo')::date FROM frequency_config) GROUP BY day ON CONFLICT(day) DO UPDATE SET visitors=excluded.visitors,source='direct'");
 await q("INSERT INTO frequency_rollups(day,weekly,monthly) SELECT "+today+"-1,CASE WHEN "+today+"-7>=(started_at AT TIME ZONE 'America/Sao_Paulo')::date THEN (SELECT count(DISTINCT member_key)::int FROM frequency_days WHERE source='direct' AND day BETWEEN "+today+"-7 AND "+today+"-1) END,CASE WHEN "+today+"-30>=(started_at AT TIME ZONE 'America/Sao_Paulo')::date THEN (SELECT count(DISTINCT member_key)::int FROM frequency_days WHERE source='direct' AND day BETWEEN "+today+"-30 AND "+today+"-1) END FROM frequency_config ON CONFLICT(day) DO NOTHING");
 await q("DELETE FROM frequency_days WHERE day<"+today+"-89");
}
