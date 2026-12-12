import {createHash} from 'node:crypto';
const endpoint='https://ws.audioscrobbler.com/2.0/';
export const configured=()=>process.env.LASTFM_ENABLED==='true'&&!!process.env.LASTFM_API_KEY&&!!process.env.LASTFM_SHARED_SECRET&&!!process.env.APP_URL;
export function signature(params,secret){return createHash('md5').update(Object.keys(params).filter(k=>!['format','callback','api_sig'].includes(k)).sort().map(k=>k+params[k]).join('')+secret,'utf8').digest('hex')}
export function authorization(state){const cb=new URL('/api/integrations/lastfm/callback',process.env.APP_URL);cb.searchParams.set('state',state);const u=new URL('https://www.last.fm/api/auth/');u.searchParams.set('api_key',process.env.LASTFM_API_KEY);u.searchParams.set('cb',cb.href);return u.href}
const error=(message,status=503)=>Object.assign(Error(message),{status});
async function request(method,args={},signed=false,metadata=false){
 if(!configured())throw error('Last.fm ainda não configurado.');
 const p={method,api_key:process.env.LASTFM_API_KEY,...args};
 if(signed)p.api_sig=signature(p,process.env.LASTFM_SHARED_SECRET);
 const u=new URL(endpoint);u.search=new URLSearchParams({...p,format:'json'});
 let j,r;try{r=await fetch(u,{signal:AbortSignal.timeout(7000),redirect:'error',headers:{'User-Agent':'OurPlace/0.10.32 (+https://ourplacenetwork.netlify.app/)'}})}catch{throw error('Last.fm temporariamente indisponível.')}
 const retry=r.headers.get('retry-after'),retryAfter=retry?(/^\d+$/.test(retry)?Number(retry):Math.max(0,(Date.parse(retry)-Date.now())/1000)):0;
 try{j=await r.json()}catch{throw Object.assign(error('Last.fm temporariamente indisponível.'),{upstreamStatus:r.status,retryAfter})}
 if(!r.ok||!j||typeof j!=='object'||j.error){const code=Number(j?.error)||0;throw Object.assign(error(code===14||code===15?'Autorização inválida ou expirada. Inicie novamente.':'Last.fm não disponibilizou estes dados agora.',[14,15,6,7,17].includes(code)?400:503),{lastfmCode:code,upstreamStatus:r.status,retryAfter})}
 return metadata?{data:j,headers:r.headers,status:r.status}:j;
}
export async function identify(token){const j=await request('auth.getSession',{token},true);const name=j.session?.name;if(typeof name!=='string'||!name.trim()||name.length>100||!j.session?.key)throw error('Não foi possível confirmar a conta Last.fm.');return name}
const clean=x=>typeof x==='string'?x.slice(0,300):'';
const list=x=>Array.isArray(x)?x:[];
export function normalize(recent,top){return {recent:list(recent?.recenttracks?.track).slice(0,5).map(t=>({name:clean(t.name),artist:clean(t.artist?.['#text']),album:clean(t.album?.['#text']),nowPlaying:t['@attr']?.nowplaying==='true'})).filter(t=>t.name&&t.artist),artists:list(top?.topartists?.artist).slice(0,5).map(t=>clean(t.name)).filter(Boolean)}}
export async function vitrola(user){const [recent,top]=await Promise.all([request('user.getRecentTracks',{user,limit:5}),request('user.getTopArtists',{user,limit:5,period:'1month'})]);return normalize(recent,top)}
export function canView(visibility,own,friend){return own||visibility==='members'||visibility==='friends'&&friend}

// Last.fm tokens are opaque, not hexadecimal digests.
export function validCallback(state,token){return typeof state==='string'&&/^[a-f0-9]{64}$/.test(state)&&typeof token==='string'&&/^[A-Za-z0-9_-]{1,256}$/.test(token)}

export const periods=['7day','1month','3month','6month','12month','overall'];
export const chartKinds=['artists','albums','tracks'];
// Deliberately conservative shared application cache. No heuristic freshness in production by default.
// Only bounded diagnostic categories leave this function; no raw headers or user data are logged.
export const cacheReasons=['no_store','no_cache','private','pragma_no_cache','vary','vary_star','vary_accept_encoding','no_freshness','freshness_absent','invalid_cache_control','invalid_max_age','invalid_s_maxage','invalid_expires','invalid_age','invalid_date','invalid_status','revalidation_required','cookie_present','expired','payload_too_large','heuristic_candidate','heuristic_used'];
const tokenPattern=/^[!#$%&'*+.^_\x60|~0-9A-Za-z-]+$/;
function directives(raw){
 const map=new Map();
 if(raw===null)return {map,valid:true};
 if(!raw.trim())return {map,valid:false};
 const parts=[];let part='',quoted=false,escaped=false;
 for(const c of raw){
  if(escaped){part+=c;escaped=false;continue}
  if(quoted&&c==='\\'){part+=c;escaped=true;continue}
  if(c==='"'){quoted=!quoted;part+=c;continue}
  if(c===','&&!quoted){parts.push(part);part='';continue}
  part+=c;
 }
 if(quoted||escaped)return {map,valid:false};
 parts.push(part);
 for(const p of parts){
  const s=p.trim();if(!s)continue;
  const i=s.indexOf('='),key=(i<0?s:s.slice(0,i).trim()).toLowerCase(),value=i<0?null:s.slice(i+1).trim();
  if(!tokenPattern.test(key))return {map,valid:false};
  if(map.has(key))return {map,valid:false,duplicate:key};
  map.set(key,value);
  if(value!==null&&!tokenPattern.test(value)&&!/^"(?:[^"\\\r\n]|\\[^\r\n])*"$/.test(value))return {map,valid:false,malformed:key};
 }
 return {map,valid:true};
}
function seconds(raw){
 if(typeof raw!=='string'||!/^(?:[0-9]+|"[0-9]+")$/.test(raw))return null;
 const n=Number(raw.replace(/"/g,''));return Number.isSafeInteger(n)&&n>=0?n:null;
}
// Accept the three HTTP-date formats, rejecting impossible dates and non-HTTP strings.
// Deliberately reject obsolete dates that cannot be parsed consistently by the runtime.
function httpDate(raw){
 if(typeof raw!=='string')return null;
 const s=raw.trim();
 if(!/^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), [0-9]{2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) [0-9]{4} [0-9]{2}:[0-9]{2}:[0-9]{2} GMT|(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), [0-9]{2}-(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2} GMT|(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (?: [0-9]|[0-9]{2}) [0-9]{2}:[0-9]{2}:[0-9]{2} [0-9]{4})$/.test(s))return null;
 const d=Date.parse(s);if(!Number.isFinite(d))return null;
 const canonical=new Date(d).toUTCString();
 if(s.includes(',')&&!s.includes('-'))return canonical===s?d:null;
 const day=s.includes('-')?Number(s.match(/, ([0-9]{2})-/)[1]):Number(s.slice(8,10));
 const month=s.match(/Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/)[0];
 const time=s.match(/[0-9]{2}:[0-9]{2}:[0-9]{2}/)[0];
 return new Date(d).getUTCDate()===day&&canonical.includes(' '+month+' ')&&canonical.includes(time)&&canonical.startsWith(s.slice(0,3))?d:null;
}
export function cacheDecision(headers,target,now=Date.now(),options={}){
 const reject=reason=>({ttl:0,reason});
 const {map,valid,duplicate,malformed}=directives(headers.get('cache-control'));
 // Fail closed even if another directive could otherwise authorize storage.
 if(map.has('no-store'))return reject('no_store');
 if(map.has('no-cache'))return reject('no_cache');
 if(map.has('private'))return reject('private');
 if(/no-cache/i.test(headers.get('pragma')||''))return reject('pragma_no_cache');
 const vary=headers.get('vary');
 if(vary!==null){const fields=vary.toLowerCase().split(',').map(v=>v.trim());return reject(fields.includes('*')?'vary_star':fields.every(v=>v==='accept-encoding')?'vary_accept_encoding':'vary')}
 if(!valid){const k=duplicate||malformed;return reject(k==='max-age'?'invalid_max_age':k==='s-maxage'?'invalid_s_maxage':'invalid_cache_control')}
 if(headers.get('set-cookie')!==null)return reject('cookie_present');
 if(options.status!==undefined&&options.status!==200)return reject('invalid_status');
 const max=map.has('max-age')?seconds(map.get('max-age')):null;
 const shared=map.has('s-maxage')?seconds(map.get('s-maxage')):null;
 if(map.has('max-age')&&max===null)return reject('invalid_max_age');
 if(map.has('s-maxage')&&shared===null)return reject('invalid_s_maxage');
 const rawDate=headers.get('date'),date=rawDate===null?null:httpDate(rawDate);
 if(rawDate!==null&&date===null)return reject('invalid_date');
 const rawAge=headers.get('age'),ageValue=rawAge===null?0:seconds(rawAge);
 if(ageValue===null||rawAge?.includes('"'))return reject('invalid_age');
 const age=Math.max(ageValue,date===null?0:Math.max(0,(now-date)/1000));
 const rawExpires=headers.get('expires'),expires=rawExpires===null?null:httpDate(rawExpires);
 // Invalid Expires is never a heuristic candidate. Valid explicit max-age takes precedence.
 if(shared===null&&max===null&&rawExpires!==null&&expires===null)return reject('invalid_expires');
 let remaining;
 if(shared!==null||max!==null)remaining=(shared??max)-age;
 else if(expires!==null)remaining=date===null?expires-now-age*1000:(expires-date)-age*1000,remaining/=1000;
 else {
  if(map.has('must-revalidate')||map.has('proxy-revalidate')||map.has('must-understand'))return reject('revalidation_required');
  // Candidate requires a successful public GET on the allowlisted music endpoint.
  // Explicit opt-in is a server setting, never a client parameter.
  if(options.status!==200||options.publicGet!==true)return reject('freshness_absent');
  if(options.heuristic!==true)return reject('heuristic_candidate');
  const ttl=Math.max(0,Math.floor(Math.min(target,options.heuristicTarget||0)-age));
  return ttl>0?{ttl,reason:null,mode:'heuristic'}:reject('expired');
 }
 const ttl=Math.max(0,Math.floor(Math.min(target,remaining)));
 return ttl>0?{ttl,reason:null}:reject('expired');
}
export function cacheSeconds(headers,target,now=Date.now()){return cacheDecision(headers,target,now).ttl}
function artistName(t){return clean(typeof t.artist==='string'?t.artist:t.artist?.name||t.artist?.['#text'])}
export function normalizeMusic(kind,j){
 const source=kind==='recent'?j?.recenttracks?.track:kind==='artists'?j?.topartists?.artist:kind==='albums'?j?.topalbums?.album:j?.toptracks?.track;
 return list(source).slice(0,kind==='recent'?10:15).map(t=>{
 const item={name:clean(t.name),artist:artistName(t),album:clean(t.album?.['#text']),nowPlaying:t['@attr']?.nowplaying==='true',playedAt:kind==='recent'&&/^\d{1,12}$/.test(String(t.date?.uts||''))?Number(t.date.uts):null,plays:kind==='recent'?null:Math.max(0,Math.min(Number(t.playcount)||0,1e9))};
 return item;
 }).filter(t=>t.name&&(kind==='artists'||t.artist));
}
export async function musicSection(user,kind,period='1month',limit=kind==='recent'?10:15){
 if(kind!=='recent'&&(!chartKinds.includes(kind)||!periods.includes(period)))throw error('Consulta inválida',400);
 const methods={recent:'user.getRecentTracks',artists:'user.getTopArtists',albums:'user.getTopAlbums',tracks:'user.getTopTracks'};
 const {data,headers,status}=await request(methods[kind],{user,limit:Math.max(1,Math.min(kind==='recent'?10:15,Number.isInteger(limit)?limit:15)),...(kind==='recent'?{}:{period})},false,true);
 const fetchedAt=new Date().toISOString();
 const decision=cacheDecision(headers,kind==='recent'?60:21600,Date.now(),{status,publicGet:true,heuristic:process.env.LASTFM_HEURISTIC_CACHE==='true',heuristicTarget:kind==='recent'?60:1800});
 return {items:normalizeMusic(kind,data),fetchedAt,ttl:decision.ttl,cacheReason:decision.reason,cacheMode:decision.mode||'explicit'};
}
