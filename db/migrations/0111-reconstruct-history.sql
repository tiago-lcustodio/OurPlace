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
