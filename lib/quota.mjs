// Reference allowances are not account entitlements. Manual readings must be confirmed in provider consoles.
export const quotas=[
 {id:'netlify_credits',provider:'Netlify',label:'Créditos por ciclo',unit:'créditos',reference:300,period:'monthly',url:'https://app.netlify.com/'},
 {id:'neon_compute',provider:'Neon',label:'Computação por projeto',unit:'CU-h',reference:100,period:'monthly',url:'https://console.neon.tech/'},
 {id:'neon_storage',provider:'Neon',label:'Armazenamento por projeto',unit:'GB',reference:1,period:'storage',url:'https://console.neon.tech/'},
 {id:'neon_transfer',provider:'Neon',label:'Transferência pública por projeto',unit:'GB',reference:5,period:'monthly',url:'https://console.neon.tech/'},
 {id:'brevo_email',provider:'Brevo',label:'E-mails por dia',unit:'e-mails',reference:300,period:'daily',url:'https://app.brevo.com/'}
];
export function quotaReading(d,now=new Date()){
 const spec=quotas.find(s=>s.id===d.id);
 const number=x=>typeof x==='number'?x:typeof x==='string'&&x.trim()!==''?Number(x):NaN;
 const used=number(d.used),limit=number(d.limit);
 if(!spec||!Number.isFinite(used)||used<0||used>1e12||!Number.isFinite(limit)||limit<=0||limit>1e12)throw Error('Informe consumo e franquia válidos.');
 const reset=String(d.reset_at||'');
 if(spec.period!=='storage'&&(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/.test(reset)||!Number.isFinite(Date.parse(reset))||Date.parse(reset)<=+now||Date.parse(reset)>+now+(spec.period==='daily'?2:40)*86400000))throw Error('Informe a próxima renovação da franquia, no futuro.');
 return {id:spec.id,used,limit,reset_at:spec.period==='storage'?null:new Date(reset).toISOString()};
}
export const quotaDDL="CREATE TABLE IF NOT EXISTS admin_quota_readings (id text PRIMARY KEY, used double precision NOT NULL CHECK(used>=0), quota_limit double precision NOT NULL CHECK(quota_limit>0), reset_at timestamptz, observed_at timestamptz NOT NULL DEFAULT now())";
export function quotaState(reading,now=new Date()){
 if(!reading)return {state:'unknown',percent:null};
 const pct=100*Number(reading.used)/Number(reading.quota_limit);
 const age=+now-+new Date(reading.observed_at);
 if(!Number.isFinite(pct)||pct<0||!Number.isFinite(age)||age<0||age>86400000||(reading.reset_at&&+new Date(reading.reset_at)<=+now))return {state:'stale',percent:null};
 return {state:pct>=100?'critical':pct>=90?'danger':pct>=75?'warn':pct>=50?'watch':'ok',percent:pct};
}

export const historyDDL="CREATE TABLE IF NOT EXISTS admin_quota_history (id text NOT NULL, day date NOT NULL, source text NOT NULL, used double precision NOT NULL CHECK(used>=0), quota_limit double precision, reset_at timestamptz, observed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(id,day,source))";
export async function saveHistory(q,r,source='manual'){
 await q("INSERT INTO admin_quota_history(id,day,source,used,quota_limit,reset_at) VALUES($1,(now() AT TIME ZONE 'UTC')::date,$2,$3,$4,$5) ON CONFLICT(id,day,source) DO UPDATE SET used=excluded.used,quota_limit=excluded.quota_limit,reset_at=excluded.reset_at,observed_at=now()",[r.id,source,r.used,r.limit??null,r.reset_at??null]);
}
export function brevoBalance(data){
 const plans=Array.isArray(data?.plan)?data.plan.filter(p=>p.type==='free'&&p.creditsType==='sendLimit'):[];
 if(plans.length!==1||typeof plans[0].credits!=='number'||!Number.isFinite(plans[0].credits)||plans[0].credits<0)return null;
 return plans[0].credits;
}
export async function collectQuotaHistory(q,env,fetcher=fetch){
 await q(historyDDL);
 const [db]=await q('SELECT pg_database_size(current_database())::text AS bytes');
 if(db&&Number.isFinite(Number(db.bytes)))await saveHistory(q,{id:'neon_logical',used:Number(db.bytes)/1048576},'postgresql');
 if(env.BREVO_API_KEY){
 try{const response=await fetcher('https://api.brevo.com/v3/account',{headers:{'api-key':env.BREVO_API_KEY,accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(7000)});if(!response.ok)throw Error('HTTP');const balance=brevoBalance(await response.json());if(balance===null)throw Error('schema');await saveHistory(q,{id:'brevo_balance',used:balance},'brevo_account')}
 catch{console.error('Brevo quota reading unavailable');}
 }
 await q("DELETE FROM admin_quota_history WHERE day<(now() AT TIME ZONE 'UTC')::date-89");
}
