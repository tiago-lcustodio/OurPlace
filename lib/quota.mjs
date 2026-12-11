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
