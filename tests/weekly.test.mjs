import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseSuggestion,publicQuestion} from '../lib/weekly.mjs';
import {homeTips,nextHomeTip} from '../public/greetings.js';
test('FIFO skips last author only when alternative exists',()=>{const a={id:1,owner:1},b={id:2,owner:1},c={id:3,owner:2};assert.equal(chooseSuggestion([a,b,c],1),c);assert.equal(chooseSuggestion([a,b],1),a);assert.equal(chooseSuggestion([a,b,c],null),a);assert.equal(chooseSuggestion([],1),null)});
test('question projection omits author',()=>{const x=publicQuestion({id:1,question:'Oi?',starts_on:'2026-12-12',suggested_by:5});assert.equal('suggested_by' in x,false);assert.equal(publicQuestion({hidden:true}),null)});
test('all tips once per cycle',()=>{let pool=[],seen=new Set();for(let i=0;i<homeTips.length;i++){const x=nextHomeTip(homeTips,pool,()=>0);assert.equal(seen.has(x.tip),false);seen.add(x.tip);pool=x.remaining}assert.equal(pool.length,0);assert.equal(seen.size,150)});
