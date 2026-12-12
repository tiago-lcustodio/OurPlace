import test from 'node:test';
import assert from 'node:assert/strict';
import {changeOwnership} from '../lib/community-ownership.mjs';
const fail=(m,status)=>{throw Object.assign(Error(m),{status})};
function fixture({owner='1',members=['1','2'],offer=null,limit=7,forum_hidden=false}={}){
 const c={id:'10',owner,founder:'1',forum_hidden},calls=[];
 const run=async(s,p=[])=>{calls.push([s,p]);if(s.startsWith('SELECT * FROM community_ownership_offers'))return offer?[offer]:[];if(s.startsWith('SELECT id,role,community_limit'))return [{id:p[0],role:'member',community_limit:limit}];if(s.startsWith('SELECT count(*)'))return [{n:0}];if(s.startsWith('SELECT 1 FROM members'))return (p.length===1?members.length:members.includes(String(p[1])))?[{}]:[];if(s.startsWith('SELECT 1 FROM'))return [];return []};
 return {c,calls,act:(uid,action,user)=>changeOwnership({run,c,uid,d:{action,user},fail,termsVersion:'2026-12-12'})};
}
test('proposal does not transfer ownership',async()=>{const f=fixture();await f.act('1','offerOwnership','2');assert.ok(f.calls.some(([s])=>s.startsWith('INSERT INTO community_ownership_offers')));assert.ok(!f.calls.some(([s])=>s.startsWith('UPDATE communities')))});
test('only intended recipient can accept, founder never changes',async()=>{const f=fixture({offer:{sender:'1',recipient:'2'}});await assert.rejects(()=>f.act('3','acceptOwnership'));await f.act('2','acceptOwnership');assert.ok(f.calls.some(([s])=>s==='UPDATE communities SET owner=$2 WHERE id=$1'));assert.ok(f.calls.some(([s,p])=>s.includes('INSERT INTO community_ownership_history')&&p[1]==='transfer'));assert.equal(f.c.founder,'1')});
test('adoption rejects occupied ownership and outside claims in member-filled communities',async()=>{await assert.rejects(()=>fixture().act('2','adoptOwnership'));await assert.rejects(()=>fixture({owner:null,members:['2']}).act('3','adoptOwnership'));const f=fixture({owner:null,members:[]});await f.act('3','adoptOwnership');assert.ok(f.calls.some(([s,p])=>s.includes('INSERT INTO community_ownership_history')&&p[1]==='adopt'))});
test('abandonment relinquishes owner and keeps historical founder',async()=>{const f=fixture();await f.act('1','abandonOwnership');assert.ok(f.calls.some(([s])=>s==='UPDATE communities SET owner=NULL WHERE id=$1'));assert.ok(f.calls.some(([s,p])=>s.includes('INSERT INTO community_ownership_history')&&p[1]==='abandon'))});
test('ownership limit applies to adoption',async()=>{await assert.rejects(()=>fixture({owner:null,members:[],limit:0}).act('3','adoptOwnership'))});

test('empty restricted forums cannot be claimed by outsiders',async()=>{await assert.rejects(()=>fixture({owner:null,members:[],forum_hidden:true}).act('3','adoptOwnership'))});
