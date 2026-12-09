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
 let j,r;try{r=await fetch(u,{signal:AbortSignal.timeout(7000),redirect:'error',headers:{'User-Agent':'OurPlace/0.10.2 (+https://ourplacenetwork.netlify.app/)'}})}catch{throw error('Last.fm temporariamente indisponível.')}
 const retry=r.headers.get('retry-after'),retryAfter=retry?(/^\d+$/.test(retry)?Number(retry):Math.max(0,(Date.parse(retry)-Date.now())/1000)):0;
 try{j=await r.json()}catch{throw Object.assign(error('Last.fm temporariamente indisponível.'),{upstreamStatus:r.status,retryAfter})}
 if(!r.ok||!j||typeof j!=='object'||j.error){const code=Number(j?.error)||0;throw Object.assign(error(code===14||code===15?'Autorização inválida ou expirada. Inicie novamente.':'Last.fm não disponibilizou estes dados agora.',[14,15,6,7,17].includes(code)?400:503),{lastfmCode:code,upstreamStatus:r.status,retryAfter})}
 return metadata?{data:j,headers:r.headers}:j;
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
// Never retain a response absent explicit freshness, or requiring revalidation.
// One primary rejection reason per response, with the same precedence and TTL as before.
// Only bounded labels are persisted; never store raw headers, URLs or identities.
export const cacheReasons=['no_store','no_cache','private','pragma_no_cache','vary','vary_star','vary_accept_encoding','no_freshness','expired','payload_too_large'];
export function cacheDecision(headers,target,now=Date.now()){
 const cc=(headers.get('cache-control')||'').toLowerCase();
 if(/(?:^|,)\s*no-store(?:\s*[=,]|\s*$)/.test(cc))return {ttl:0,reason:'no_store'};
 if(/(?:^|,)\s*no-cache(?:\s*[=,]|\s*$)/.test(cc))return {ttl:0,reason:'no_cache'};
 if(/(?:^|,)\s*private(?:\s*[=,]|\s*$)/.test(cc))return {ttl:0,reason:'private'};
 if(/no-cache/i.test(headers.get('pragma')||''))return {ttl:0,reason:'pragma_no_cache'};
 const vary=(headers.get('vary')||'').trim();
 if(vary){const fields=vary.toLowerCase().split(',').map(v=>v.trim());return {ttl:0,reason:fields.includes('*')?'vary_star':fields.every(v=>v==='accept-encoding')?'vary_accept_encoding':'vary'}}
 const max=cc.match(/(?:^|,)\s*(?:s-maxage)\s*=\s*"?(\d+)/)||cc.match(/(?:^|,)\s*max-age\s*=\s*"?(\d+)/);
 const date=Date.parse(headers.get('date')||''),age=Math.max(0,Number(headers.get('age'))||0,Number.isFinite(date)?(now-date)/1000:0);
 const expires=Date.parse(headers.get('expires')||'');
 if(!max&&!Number.isFinite(expires))return {ttl:0,reason:'no_freshness'};
 const freshness=max?Number(max[1])-age:(expires-now)/1000;
 const ttl=Math.max(0,Math.floor(Math.min(target,freshness)));
 return {ttl,reason:ttl>0?null:'expired'};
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
export async function musicSection(user,kind,period='1month'){
 if(kind!=='recent'&&(!chartKinds.includes(kind)||!periods.includes(period)))throw error('Consulta inválida',400);
 const methods={recent:'user.getRecentTracks',artists:'user.getTopArtists',albums:'user.getTopAlbums',tracks:'user.getTopTracks'};
 const {data,headers}=await request(methods[kind],{user,limit:kind==='recent'?10:15,...(kind==='recent'?{}:{period})},false,true);
 const fetchedAt=new Date().toISOString();
 const decision=cacheDecision(headers,kind==='recent'?60:21600);
 return {items:normalizeMusic(kind,data),fetchedAt,ttl:decision.ttl,cacheReason:decision.reason};
}
