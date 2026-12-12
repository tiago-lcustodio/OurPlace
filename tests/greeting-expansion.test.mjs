import test from 'node:test';
import assert from 'node:assert/strict';
import {slogans,homeTips,nextHomeTip} from '../public/greetings.js';
test('expanded greeting pool and distinct messages',()=>{assert.equal(slogans.length,300);assert.equal(new Set(slogans.map(JSON.stringify)).size,300);let pool=[],seen=new Set();for(let i=0;i<slogans.length;i++){const x=nextHomeTip(slogans,pool,()=>0);assert.equal(seen.has(x.tip),false);seen.add(x.tip);pool=x.remaining}assert.equal(pool.length,0)});
test('discovery of lesser-known features',()=>{for(const feature of ['cápsula','Livro de Visitas','Temas e selos','cartão','enquete','recíproco','trajetória'])assert.ok(homeTips.some(x=>x.includes(feature)))});
