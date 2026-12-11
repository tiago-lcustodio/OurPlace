import test from 'node:test';
import assert from 'node:assert/strict';
import {historyPhrase,milestonePhrases} from '../public/history-phrases.js';
test('all current collective milestones have distinct short phrases',()=>{
 const expected={members:[2,5,7,10,25,50,100,250,500,1000],friendships:[1,10,50,100,250,500,1000],communities:[1,5,10,25,50,100,250,500],community:[5,10,20,50,100,200,500,1000],vitrolas:[1,5,10,20,50,100],events:[1,5,10,25,50]};
 for(const [kind,levels] of Object.entries(expected)){const lines=levels.map(n=>historyPhrase(kind,n));assert.equal(new Set(lines).size,levels.length);for(const n of levels){assert.ok(Object.hasOwn(milestonePhrases[kind],n));assert.ok(historyPhrase(kind,n).length<=100)}}
 assert.equal(historyPhrase('members',2),'O fundador ganha companhia.');
});
test('personal and community events and anniversaries have captions',()=>{for(const k of ['ingress','friend','created','joined','vitrola','foundation','personalAnniversary','communityAnniversary','anniversary','manual'])assert.ok(historyPhrase(k)!=='Mais uma lembrança para guardar.');assert.ok(historyPhrase('personalAnniversary')!==historyPhrase('communityAnniversary'));assert.ok(historyPhrase('manual',null,'O nascimento do OurPlace')!==historyPhrase('manual'))});
test('fallback is deterministic and safe for unknown kinds',()=>{assert.equal(historyPhrase('future'),historyPhrase('future'));assert.equal(historyPhrase('__proto__'),'Mais uma lembrança para guardar.')});
