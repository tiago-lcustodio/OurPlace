import {randomUUID} from 'node:crypto';
const denied=(message,status=429)=>Object.assign(Error(message),{status});
const metricNames=new Set(['external_calls','cache_hits','cache_misses','cache_skipped','blocked','errors','rate_errors','deduplicated']);
export async function metric(run,kind){
 if(!metricNames.has(kind))throw Error('Invalid metric');
 await run("INSERT INTO lastfm_metrics(day,"+kind+") VALUES((now() AT TIME ZONE 'UTC')::date,1) ON CONFLICT(day) DO UPDATE SET "+kind+"=lastfm_metrics."+kind+"+1");
}
export const control=async run=>(await run('SELECT *,now() AS clock,(now() AT TIME ZONE \'UTC\')::date::text AS utc_day,date_trunc(\'minute\',now()) AS utc_minute FROM lastfm_control WHERE singleton'))[0];
export function decide(c){
 if(!c||!c.enabled||c.suspended)return 'disabled';
 const now=+new Date(c.clock);
 if(c.pause_until&&+new Date(c.pause_until)>now)return 'paused';
 if(c.lease_until&&+new Date(c.lease_until)>now)return 'busy';
 const minute=+new Date(c.minute_bucket)===+new Date(c.utc_minute)?c.minute_used:0;
 const day=String(c.day_bucket).slice(0,10)===c.utc_day?c.day_used:0;
 if(minute>=c.minute_limit||day>=c.daily_limit)return 'budget';
 return 'allow';
}
export function failurePolicy(e,prior=0){
 const code=Number(e?.lastfmCode),status=Number(e?.upstreamStatus);
 if(code===26||code===10)return {suspended:true,seconds:0,failures:prior+1,label:code===26?'key_suspended':'invalid_key'};
 if(code===29||status===429)return {suspended:false,seconds:Math.max(900,Math.min(2147483647,Math.ceil(Number(e.retryAfter)||0))),failures:prior+1,label:'rate_limit'};
 if(e?.status===400||[6,7,14,15,17].includes(code))return {suspended:false,seconds:0,failures:prior,label:'request_rejected'};
 const failures=prior+1;
 return {suspended:false,seconds:failures>=3?Math.min(900,30*2**Math.min(5,failures-3)):0,failures,label:'upstream_failure'};
}
// A single shared lease, with atomic reservation before network I/O.
// No database connection is held during the external request.
export function makeGuard({tx}){
 async function reserve(recheck){
 const lease=randomUUID();
 const decision=await tx(async run=>{
 const [c]=await run("SELECT *,now() AS clock,(now() AT TIME ZONE 'UTC')::date::text AS utc_day,date_trunc('minute',now()) AS utc_minute,day_bucket::text AS day_bucket FROM lastfm_control WHERE singleton FOR UPDATE");
 if(c?.enabled&&!c.suspended&&recheck){const cached=await recheck(run);if(cached){await metric(run,'deduplicated');return {cached}}}
 const outcome=decide(c);
 if(outcome!=='allow'){await metric(run,outcome==='busy'?'deduplicated':'blocked');return outcome}
 await run("UPDATE lastfm_control SET lease_id=$1,lease_until=now()+interval '30 seconds',minute_used=CASE WHEN minute_bucket=date_trunc('minute',now()) THEN minute_used+1 ELSE 1 END,minute_bucket=date_trunc('minute',now()),day_used=CASE WHEN day_bucket=(now() AT TIME ZONE 'UTC')::date THEN day_used+1 ELSE 1 END,day_bucket=(now() AT TIME ZONE 'UTC')::date WHERE singleton",[lease]);
 await metric(run,'external_calls');return 'allow';
 });
 if(decision?.cached)return decision;
 if(decision!=='allow')throw denied(decision==='busy'?'Consulta musical em andamento. Tente novamente em instantes.':decision==='budget'?'Limite temporário de consultas musicais atingido.':'Consultas Last.fm temporariamente pausadas.',decision==='disabled'||decision==='paused'?503:429);
 return {lease};
 }
 async function finish(lease,e){
 await tx(async run=>{
 const [c]=await run('SELECT failures FROM lastfm_control WHERE singleton AND lease_id=$1 FOR UPDATE',[lease]);if(!c)return;
 if(!e){await run('UPDATE lastfm_control SET lease_id=NULL,lease_until=NULL,failures=0,pause_until=NULL,last_error=NULL WHERE singleton AND lease_id=$1',[lease]);return}
 const p=failurePolicy(e,c.failures);await metric(run,'errors');if(p.label==='rate_limit')await metric(run,'rate_errors');
 await run("UPDATE lastfm_control SET lease_id=NULL,lease_until=NULL,failures=$2,pause_until=CASE WHEN $3::int>0 THEN now()+$3*interval '1 second' ELSE NULL END,suspended=suspended OR $4,last_error=$5 WHERE singleton AND lease_id=$1",[lease,p.failures,p.seconds,p.suspended,p.label]);
 });
 }
 // Recheck cache under the shared control-row lock, before charging the budget.
 async function call(fn,{recheck}={}){
 const reserved=await reserve(recheck);if(reserved.cached)return reserved.cached;const lease=reserved.lease;let result;
 try{result=await fn()}catch(e){await finish(lease,e);throw e}
 await finish(lease,null);return result;
 }
 return {call};
}
export function commonArtists(a,b){
 const key=s=>String(s||'').normalize('NFKC').trim().toLowerCase();
 const names=new Set(b.map(x=>key(x.name)).filter(Boolean)),seen=new Set();return a.filter(x=>{const k=key(x.name);if(!names.has(k)||seen.has(k))return false;seen.add(k);return true}).map(x=>x.name).slice(0,15);
}
