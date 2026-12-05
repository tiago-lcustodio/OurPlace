import {randomBytes,scryptSync,timingSafeEqual,createHash,randomInt} from 'node:crypto';
export const token=()=>randomBytes(32).toString('hex');
export const digest=x=>createHash('sha256').update(String(x)).digest('hex');
export const code=()=>String(randomInt(100000,1000000));
export function hash(p){const s=randomBytes(16).toString('hex');return s+':'+scryptSync(p,s,64).toString('hex')}
export function verify(p,h){try{const [s,k]=h.split(':');return timingSafeEqual(Buffer.from(k,'hex'),scryptSync(p,s,64))}catch{return false}}
export function password(p){if(typeof p!=='string'||p.length<10||p.length>128)throw Object.assign(Error('Senha: 10 a 128 caracteres'),{status:400});return p}
