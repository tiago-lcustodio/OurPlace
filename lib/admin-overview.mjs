// Read-only aggregate queries. No member-level tracking, message content or provider requests.
export const overviewQueries={
 totals:`SELECT
 (SELECT count(*)::int FROM users) members,
 (SELECT json_build_object('founder_invites',(SELECT count(*)::int FROM invite_history h JOIN users u ON u.id=h.inviter WHERE h.status='used' AND u.member_number=1),'other_invites',(SELECT count(*)::int FROM invite_history h JOIN users u ON u.id=h.inviter WHERE h.status='used' AND u.member_number<>1),'other_inviters',(SELECT count(DISTINCT h.inviter)::int FROM invite_history h JOIN users u ON u.id=h.inviter WHERE u.member_number<>1 AND h.status<>'cancelled'),'other_recruiters',(SELECT count(DISTINCT h.inviter)::int FROM invite_history h JOIN users u ON u.id=h.inviter WHERE u.member_number<>1 AND h.status='used'),'creators',(SELECT count(DISTINCT owner)::int FROM communities),'memberships',(SELECT count(DISTINCT user_id)::int FROM members),'voters',(SELECT count(DISTINCT voter)::int FROM poll_votes),'community_active',(SELECT count(DISTINCT uid)::int FROM (SELECT author AS uid FROM topics UNION SELECT author FROM posts UNION SELECT voter FROM poll_votes UNION SELECT author FROM polls) x),'scrap_authors',(SELECT count(DISTINCT author)::int FROM scraps WHERE author<>recipient),'scrap_7',(SELECT count(DISTINCT author)::int FROM scraps WHERE author<>recipient AND created_at>=now()-interval '7 days'),'scrap_30',(SELECT count(DISTINCT author)::int FROM scraps WHERE author<>recipient AND created_at>=now()-interval '30 days'),'forum_7',(SELECT count(DISTINCT uid)::int FROM (SELECT author AS uid FROM topics WHERE created_at>=now()-interval '7 days' UNION SELECT author FROM posts WHERE created_at>=now()-interval '7 days') x),'forum_30',(SELECT count(DISTINCT uid)::int FROM (SELECT author AS uid FROM topics WHERE created_at>=now()-interval '30 days' UNION SELECT author FROM posts WHERE created_at>=now()-interval '30 days') x))) autonomy,
 (SELECT json_build_object('members',count(*)::int,'release',count(*) FILTER(WHERE mail_release)::int,'friend',count(*) FILTER(WHERE mail_friend)::int,'scrap',count(*) FILTER(WHERE mail_scrap)::int,'testimonial',count(*) FILTER(WHERE mail_testimonial)::int,'all',count(*) FILTER(WHERE mail_release AND mail_friend AND mail_scrap AND mail_testimonial)::int,'none',count(*) FILTER(WHERE NOT mail_release AND NOT mail_friend AND NOT mail_scrap AND NOT mail_testimonial)::int,'any',count(*) FILTER(WHERE mail_release OR mail_friend OR mail_scrap OR mail_testimonial)::int) FROM users) mail_preferences,
 (SELECT count(*)::int FROM users WHERE created_at>=now()-interval '7 days') new_members,
 (SELECT count(*)::int FROM users WHERE created_at>=now()-interval '30 days') new_members_30,
 (SELECT count(*)::int FROM invite_history WHERE status='used') redeemed_invites,
 (SELECT count(*)::int FROM invite_history WHERE status='pending' AND expires_at>now()) pending_invites,
 (SELECT count(*)::int FROM invite_history WHERE status='cancelled') cancelled_invites,
 (SELECT count(*)::int FROM invite_history WHERE status='pending' AND expires_at<=now()) expired_invites,
 (SELECT count(*)::int FROM (SELECT DISTINCT least(sender,receiver),greatest(sender,receiver) FROM friendships WHERE accepted) f) friendships,
 (SELECT count(*)::int FROM friendships WHERE NOT accepted) friend_requests,
 (SELECT count(*)::int FROM scraps) scraps,
 (SELECT count(*)::int FROM testimonials WHERE accepted) testimonials,
 (SELECT count(*)::int FROM communities) communities,
 (SELECT count(*)::int FROM members) memberships,
 (SELECT count(*)::int FROM topics) topics,
 (SELECT count(*)::int FROM posts) replies,
 (SELECT count(*)::int FROM social_events) events,
 (SELECT count(*)::int FROM event_posts) event_posts,
 (SELECT count(*)::int FROM album_photos) photos,
 (SELECT count(*)::int FROM polls) polls,
 (SELECT count(*)::int FROM profile_reports) reports,
 (SELECT count(*)::int FROM appeals WHERE NOT resolved) appeals,
 (SELECT count(*)::int FROM users WHERE jailed_until>now() AND banned_at IS NULL) suspended,
 (SELECT count(*)::int FROM users WHERE banned_at IS NOT NULL) banned,
 (SELECT count(*)::int FROM report_archive WHERE review_state='pending') pending_reports,
 (SELECT count(*)::int FROM report_archive WHERE review_state='abusive') abusive_reports,
 (SELECT count(*)::int FROM jail_log WHERE action='warning') warnings,
 (SELECT count(*)::int FROM integrations WHERE provider='lastfm') vitrolas,
 (SELECT count(*)::int FROM release_deliveries WHERE state='failed') release_failed,
 (SELECT count(*)::int FROM release_deliveries WHERE state='sent') release_sent,
 (SELECT count(*)::int FROM release_deliveries WHERE state='claimed') release_claimed`,
 daily:`WITH days AS (SELECT generate_series((now() AT TIME ZONE 'UTC')::date-29,(now() AT TIME ZONE 'UTC')::date,interval '1 day')::date AS day),
 activity AS (
 SELECT (created_at AT TIME ZONE 'UTC')::date AS day,'members' AS kind,count(*)::int AS n FROM users WHERE created_at>=(now() AT TIME ZONE 'UTC')::date-30 GROUP BY 1
 UNION ALL SELECT (created_at AT TIME ZONE 'UTC')::date,'scraps',count(*)::int FROM scraps WHERE created_at>=(now() AT TIME ZONE 'UTC')::date-30 GROUP BY 1
 UNION ALL SELECT (created_at AT TIME ZONE 'UTC')::date,'topics',count(*)::int FROM topics WHERE created_at>=(now() AT TIME ZONE 'UTC')::date-30 GROUP BY 1
 UNION ALL SELECT (created_at AT TIME ZONE 'UTC')::date,'replies',count(*)::int FROM posts WHERE created_at>=(now() AT TIME ZONE 'UTC')::date-30 GROUP BY 1
 UNION ALL SELECT (redeemed_at AT TIME ZONE 'UTC')::date,'invites',count(*)::int FROM invite_history WHERE status='used' AND redeemed_at>=(now() AT TIME ZONE 'UTC')::date-30 GROUP BY 1
 )
 SELECT d.day::text AS day,coalesce(sum(a.n) FILTER(WHERE a.kind='members'),0)::int AS members,coalesce(sum(a.n) FILTER(WHERE a.kind='scraps'),0)::int AS scraps,coalesce(sum(a.n) FILTER(WHERE a.kind='topics'),0)::int AS topics,coalesce(sum(a.n) FILTER(WHERE a.kind='replies'),0)::int AS replies,coalesce(sum(a.n) FILTER(WHERE a.kind='invites'),0)::int AS invites FROM days d LEFT JOIN activity a ON a.day=d.day GROUP BY d.day ORDER BY d.day`,
 ops:`SELECT day::text,kind,count::text FROM operational_counts WHERE day>=current_date-29 AND day<=current_date AND kind IN ('api_error','smtp_sent','smtp_failed','maintenance_success','technical_report_sent','lastfm_neighborhood_reveals','lastfm_neighborhood_external','lastfm_neighborhood_failed','lastfm_neighborhood_cooldown') ORDER BY day,kind`,
 music:`SELECT day::text,external_calls,errors,rate_errors,blocked,cache_hits,cache_misses,cache_skipped,deduplicated FROM lastfm_metrics WHERE day>=(now() AT TIME ZONE 'UTC')::date-29 AND day<=(now() AT TIME ZONE 'UTC')::date ORDER BY day`,
 storage:`SELECT pg_database_size(current_database())::text AS bytes`,
 lastRelease:`SELECT version,published_at FROM release_announcements ORDER BY published_at DESC LIMIT 1`
};
export async function readOverview({q,control,configured,homeAllowed,env,version,now=()=>new Date()}){
 const start=Date.now();
 const [totals,daily,ops,music,storage,lastRelease,c]=await Promise.all([q(overviewQueries.totals),q(overviewQueries.daily),q(overviewQueries.ops),q(overviewQueries.music),q(overviewQueries.storage),q(overviewQueries.lastRelease),control(q)]);
 const timestamp=now().toISOString(),day=timestamp.slice(0,10);
 const m=music.find(r=>r.day===day);
 const dbDay=String(c?.utc_day||day);
 const used=c&&(c.day_bucket instanceof Date?c.day_bucket.toISOString().slice(0,10):String(c.day_bucket).slice(0,10))===dbDay?Number(c.day_used)||0:0;
 return {timestamp,version,totals:totals[0],daily,ops,music,database:{bytes:storage[0]?.bytes??null,queryElapsedMs:Date.now()-start},lastRelease:lastRelease[0]||null,
 services:{maintenanceEnabled:env.OURPLACE_ENV==='production'&&env.NETLIFY_DEV!=='true',smtpConfigured:!!(env.SMTP_HOST&&env.MAIL_FROM),releaseEnabled:env.RELEASE_EMAILS_ENABLED==='true'&&env.OURPLACE_ENV==='production'&&env.NETLIFY_DEV!=='true'},
 lastfm:{configured:configured(),enabled:!!c?.enabled,suspended:!!c?.suspended,paused:!!(c?.pause_until&&+new Date(c.pause_until)>+new Date(timestamp)),homeEnabled:!!c?.home_enabled&&homeAllowed(),dailyLimit:c?.daily_limit??null,minuteLimit:c?.minute_limit??null,dayUsed:used,today:m||null,lastError:c?.last_error||null}};
}
