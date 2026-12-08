import {createHash} from 'node:crypto';
const endpoint='https://ws.audioscrobbler.com/2.0/';
export const configured=()=>process.env.LASTFM_ENABLED==='true'&&!!process.env.LASTFM_API_KEY&&!!process.env.LASTFM_SHARED_SECRET&&!!process.env.APP_URL;
export function signature(params,secret){return createHash('md5').update(Object.keys(params).filter(k=>!['format','callback','api_sig'].includes(k)).sort().map(k=>k+params[k]).join('')+secret,'utf8').digest('hex')}
export function authorization(state){const cb=new URL('/api/integrations/lastfm/callback',process.env.APP_URL);cb.searchParams.set('state',state);const u=new URL('https://www.last.fm/api/auth/');u.searchParams.set('api_key',process.env.LASTFM_API_KEY);u.searchParams.set('cb',cb.href);return u.href}
const error=(message,status=503)=>Object.assign(Error(message),{status});
async function request(method,args={},signed=false){
 if(!configured())throw error('Last.fm ainda não configurado.');
 const p={method,api_key:process.env.LASTFM_API_KEY,...args};
 if(signed)p.api_sig=signature(p,process.env.LASTFM_SHARED_SECRET);
 const u=new URL(endpoint);u.search=new URLSearchParams({...p,format:'json'});
 let j;try{const r=await fetch(u,{signal:AbortSignal.timeout(7000),redirect:'error'});j=await r.json();if(!r.ok&&!j.error)throw Error('HTTP');}catch{throw error('Last.fm temporariamente indisponível.')}
 if(j.error)throw error(Number(j.error)===14||Number(j.error)===15?'Autorização inválida ou expirada. Inicie novamente.':'Last.fm não disponibilizou estes dados agora. Verifique a privacidade da conta e tente novamente.',Number(j.error)===14||Number(j.error)===15?400:503);
 return j;
}
export async function identify(token){const j=await request('auth.getSession',{token},true);const name=j.session?.name;if(typeof name!=='string'||!name.trim()||name.length>100||!j.session?.key)throw error('Não foi possível confirmar a conta Last.fm.');return name}
const clean=x=>typeof x==='string'?x.slice(0,300):'';
const list=x=>Array.isArray(x)?x:[];
export function normalize(recent,top){return {recent:list(recent?.recenttracks?.track).slice(0,5).map(t=>({name:clean(t.name),artist:clean(t.artist?.['#text']),album:clean(t.album?.['#text']),nowPlaying:t['@attr']?.nowplaying==='true'})).filter(t=>t.name&&t.artist),artists:list(top?.topartists?.artist).slice(0,5).map(t=>clean(t.name)).filter(Boolean)}}
export async function vitrola(user){const [recent,top]=await Promise.all([request('user.getRecentTracks',{user,limit:5}),request('user.getTopArtists',{user,limit:5,period:'1month'})]);return normalize(recent,top)}
export function canView(visibility,own,friend){return own||visibility==='members'||visibility==='friends'&&friend}

// Last.fm tokens are opaque, not hexadecimal digests.
export function validCallback(state,token){return typeof state==='string'&&/^[a-f0-9]{64}$/.test(state)&&typeof token==='string'&&/^[A-Za-z0-9_-]{1,256}$/.test(token)}
