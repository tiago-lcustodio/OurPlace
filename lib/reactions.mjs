// Shared persistence and presentation. Never return totals or reactor identities.
export const reactionKinds=Object.freeze(["agree","like","laugh","think","surprise","moved","celebrate","support"]);
const tables=Object.freeze({"scraps":"scrap_reactions","posts":"post_reactions","event_posts":"event_post_reactions"});
const tableFor=kind=>{if(!Object.hasOwn(tables,kind))throw Error('Tipo de mensagem inválido');return tables[kind]};
export const validReaction=value=>value===null||reactionKinds.includes(value);
export const reactionDDL="ALTER TABLE event_posts ADD COLUMN IF NOT EXISTS edited_at timestamptz;\nALTER TABLE event_posts ADD COLUMN IF NOT EXISTS deleted_at timestamptz;\nALTER TABLE event_posts ADD COLUMN IF NOT EXISTS deleted_by_moderator boolean NOT NULL DEFAULT false;\nCREATE TABLE IF NOT EXISTS scrap_reactions (\n  message bigint NOT NULL REFERENCES scraps(id) ON DELETE CASCADE,\n  reactor bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  reaction text NOT NULL CHECK (reaction IN ('agree','like','laugh','think','surprise','moved','celebrate','support')),\n  PRIMARY KEY (message, reactor)\n);\nCREATE INDEX IF NOT EXISTS scrap_reactions_reactor ON scrap_reactions(reactor);\nCREATE TABLE IF NOT EXISTS post_reactions (\n  message bigint NOT NULL REFERENCES posts(id) ON DELETE CASCADE,\n  reactor bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  reaction text NOT NULL CHECK (reaction IN ('agree','like','laugh','think','surprise','moved','celebrate','support')),\n  PRIMARY KEY (message, reactor)\n);\nCREATE INDEX IF NOT EXISTS post_reactions_reactor ON post_reactions(reactor);\nCREATE TABLE IF NOT EXISTS event_post_reactions (\n  message bigint NOT NULL REFERENCES event_posts(id) ON DELETE CASCADE,\n  reactor bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  reaction text NOT NULL CHECK (reaction IN ('agree','like','laugh','think','surprise','moved','celebrate','support')),\n  PRIMARY KEY (message, reactor)\n);\nCREATE INDEX IF NOT EXISTS event_post_reactions_reactor ON event_post_reactions(reactor);";
export async function ensureReactions(tx){
 await tx(async run=>{
  const ready=async()=>!!(await run("SELECT to_regclass('qualitative_reactions_schema') AS t"))[0]?.t;
  if(await ready())return;
  await run("SET LOCAL lock_timeout='4s'");
  await run("SELECT pg_advisory_xact_lock(91114)");
  if(await ready())return;
  await run(reactionDDL);
  await run('CREATE TABLE IF NOT EXISTS qualitative_reactions_schema (singleton boolean PRIMARY KEY CHECK(singleton))');
 });
}
export function summarizeReactions(rows){
 const ranked=rows.filter(r=>reactionKinds.includes(r.reaction));
 ranked.sort((a,b)=>Number(b.n)-Number(a.n)||reactionKinds.indexOf(a.reaction)-reactionKinds.indexOf(b.reaction));
 return {top:ranked.slice(0,3).map(r=>r.reaction),mine:ranked.find(r=>r.mine)?.reaction??null};
}
export async function attachReactions(run,kind,rows,uid,canReact=true){
 const table=tableFor(kind);
 const ids=rows.filter(r=>!r.deleted_at).map(r=>r.id);
 if(!ids.length)return rows;
 const communityFilter=kind==='posts'?' AND NOT EXISTS(SELECT 1 FROM bans b JOIN posts p ON p.id=r.message JOIN topics t ON t.id=p.topic WHERE b.community=t.community AND b.user_id=r.reactor)': '';
 const grouped=await run('SELECT r.message,r.reaction,count(*)::int AS n,bool_or(r.reactor=$2) AS mine FROM '+table+' r JOIN users u ON u.id=r.reactor WHERE r.message=ANY($1::bigint[]) AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.owner=$2 AND b.target=r.reactor) OR (b.target=$2 AND b.owner=r.reactor)) AND u.banned_at IS NULL AND (u.jailed_until IS NULL OR u.jailed_until<=now())'+communityFilter+' GROUP BY r.message,r.reaction',[ids,uid]);
 const byId=new Map();
 for(const r of grouped){const k=String(r.message);if(!byId.has(k))byId.set(k,[]);byId.get(k).push(r)}
 return rows.map(r=>r.deleted_at?r:{...r,reactions:{...summarizeReactions(byId.get(String(r.id))||[]),canReact}});
}
export async function setReaction({run,kind,message,parent,uid,value,noBlock,fail}){
 const table=tableFor(kind);
 if(!validReaction(value))fail('Reação inválida');
 // Parent binding prevents cross-topic, cross-event or cross-profile writes.
 const parentColumn={scraps:'recipient',posts:'topic',event_posts:'event'}[kind];
 const [target]=await run('SELECT id,author FROM '+kind+' WHERE id=$1 AND '+parentColumn+'=$2'+(kind==='posts'||kind==='event_posts'?' AND deleted_at IS NULL':'')+' FOR UPDATE',[message,parent]);
 if(!target)fail('Mensagem não encontrada',404);
 await noBlock(target.author);
 if(value===null)await run('DELETE FROM '+table+' WHERE message=$1 AND reactor=$2',[message,uid]);
 else await run('INSERT INTO '+table+'(message,reactor,reaction) VALUES($1,$2,$3) ON CONFLICT(message,reactor) DO UPDATE SET reaction=excluded.reaction',[message,uid,value]);
 return (await attachReactions(run,kind,[target],uid))[0].reactions;
}
