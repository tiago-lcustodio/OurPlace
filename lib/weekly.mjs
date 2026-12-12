export const weeklyDDL="ALTER TABLE weekly_questions ADD COLUMN IF NOT EXISTS suggested_by bigint REFERENCES users ON DELETE SET NULL;\nALTER TABLE weekly_questions ADD COLUMN IF NOT EXISTS community_week date;\nALTER TABLE weekly_questions ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;\nCREATE UNIQUE INDEX IF NOT EXISTS weekly_community_week_unique ON weekly_questions(community_week) WHERE community_week IS NOT NULL;\nCREATE TABLE IF NOT EXISTS weekly_suggestions(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,owner bigint NOT NULL REFERENCES users ON DELETE CASCADE,question text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());\nCREATE INDEX IF NOT EXISTS weekly_suggestions_order ON weekly_suggestions(created_at,id);\nCREATE INDEX IF NOT EXISTS weekly_suggestions_owner ON weekly_suggestions(owner);";
export const WEEKLY_LIMIT=3;
export function chooseSuggestion(rows,lastOwner){
 return rows.find(r=>lastOwner==null||String(r.owner)!==String(lastOwner))||rows[0]||null;
}
let ready;
export async function ensureQuestionSchema(tx){
 if(!ready)ready=tx(async run=>{await run('SELECT pg_advisory_xact_lock(91212,3)');for(const sql of weeklyDDL.split(';').map(s=>s.trim()).filter(Boolean))await run(sql)}).catch(e=>{ready=null;throw e});
 return ready;
}
export async function lockWeek(run){await run('SELECT pg_advisory_xact_lock(91212,3)')}
export async function currentWeek(run){
 const [d]=await run("SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date::text AS today,date_trunc('week',now() AT TIME ZONE 'America/Sao_Paulo')::date::text AS monday");
 return d;
}
export async function advanceWeek(run){
 const d=await currentWeek(run);
 // Preserve a legacy question active during rollout; no catch-up publication for missed weeks.
 const [current]=await run("SELECT id,question,starts_on::text,community_week::text,hidden FROM weekly_questions WHERE community_week=$1 OR (community_week IS NULL AND starts_on<=$2 AND starts_on>$2::date-7) ORDER BY (community_week IS NOT NULL) DESC,starts_on DESC LIMIT 1",[d.monday,d.today]);
 if(current)return current.hidden?null:current;
 const [last]=await run("SELECT suggested_by FROM weekly_questions WHERE community_week IS NOT NULL AND community_week<$1 ORDER BY community_week DESC LIMIT 1",[d.monday]);
 const rows=await run("SELECT s.id,s.owner,s.question FROM weekly_suggestions s JOIN users u ON u.id=s.owner WHERE u.banned_at IS NULL AND (u.jailed_until IS NULL OR u.jailed_until<=now()) ORDER BY s.created_at,s.id");
 const next=chooseSuggestion(rows,last?.suggested_by);
 if(!next)return null;
 const [published]=await run("INSERT INTO weekly_questions(question,starts_on,community_week,suggested_by) VALUES($1,$2,$3,$4) RETURNING id,question,starts_on::text,community_week::text",[next.question,d.today,d.monday,next.owner]);
 await run('DELETE FROM weekly_suggestions WHERE id=$1',[next.id]);
 return published;
}
export const publicQuestion=r=>r&&!r.hidden?{id:r.id,question:r.question,starts_on:r.starts_on,community_week:r.community_week??null}:null;
