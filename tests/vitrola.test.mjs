import test from 'node:test';
import assert from 'node:assert/strict';
import {cacheDecision,cacheSeconds,normalizeMusic,periods,chartKinds} from '../lib/lastfm.mjs';
import {musicShell,musicPeriods,homeMusicShell,neighborhoodRow,neighborhoodTrackLabel,mountHomeMusic,tuningPhrases,tuningPhrase} from '../public/vitrola.js';
const now=Date.parse('2026-12-08T20:00:00Z');
const h=o=>new Headers(o);
test('cache never exceeds freshness or local ceiling',()=>{
 assert.equal(cacheSeconds(h({'cache-control':'public, max-age=120','age':'30'}),60,now),60);
 assert.equal(cacheSeconds(h({'cache-control':'max-age=60','age':'40'}),60,now),20);
 assert.equal(cacheSeconds(h({'cache-control':'max-age=86400'}),21600,now),21600);
 assert.equal(cacheSeconds(h({'cache-control':'max-age=600, s-maxage=30'}),60,now),30);
 assert.equal(cacheSeconds(h({'expires':'Tue, 08 Dec 2026 20:00:30 GMT'}),60,now),30);
 assert.equal(cacheSeconds(h({'cache-control':'max-age=60','date':'Tue, 08 Dec 2026 19:59:30 GMT'}),60,now),30);
});
test('no persistent cache for restricted or unspecified freshness',()=>{
 for(const c of ['no-store, max-age=600','private, max-age=600','no-cache, max-age=600','max-age=0',''])assert.equal(cacheSeconds(h({'cache-control':c}),60,now),0);
 assert.equal(cacheSeconds(h({'cache-control':'max-age=600','vary':'Accept-Encoding'}),60,now),0);
 assert.equal(cacheSeconds(h({'cache-control':'max-age=600','pragma':'no-cache'}),60,now),0);
});
test('normalized data excludes images and keeps recent date and chart playcounts',()=>{
 const recent=normalizeMusic('recent',{recenttracks:{track:[{name:'Song',artist:{'#text':'Band'},album:{'#text':'Record'},date:{uts:'1234'},image:['external']},{name:'Now',artist:{'#text':'Band'},'@attr':{nowplaying:'true'}}]}});
 assert.equal(recent[0].playedAt,1234);assert.equal(recent[1].nowPlaying,true);assert.equal('image' in recent[0],false);
 assert.equal(normalizeMusic('albums',{topalbums:{album:[{name:'Record',artist:{name:'Band'},playcount:'20'}]}})[0].plays,20);
 assert.equal(normalizeMusic('tracks',{toptracks:{track:[{name:'Song',artist:{name:'Band'},playcount:'30'}]}})[0].artist,'Band');
 assert.equal(normalizeMusic('artists',{topartists:{artist:Array(20).fill({name:'Band',playcount:'10'})}}).length,15);
});
test('six matching periods, three chart types and no injected markup',()=>{
 assert.deepEqual(musicPeriods.map(x=>x[0]),periods);assert.equal(chartKinds.length,3);
 const html=musicShell('"><script>alert(1)</script>',true);
 assert.ok(!html.includes('<script>'));assert.ok(html.includes('Gerenciar integrações'));assert.ok(html.includes('Last.fm'));
});

test('cache diagnostics distinguish rejection reasons without relaxing policy',()=>{
 const cases=[
 [{'cache-control':'no-store, max-age=120'},'no_store'],
 [{'cache-control':'no-cache, max-age=120'},'no_cache'],
 [{'cache-control':'private, max-age=120'},'private'],
 [{'pragma':'no-cache','cache-control':'max-age=120'},'pragma_no_cache'],
 [{'vary':'Accept-Encoding','cache-control':'max-age=120'},'vary_accept_encoding'],
 [{'vary':'Accept-Encoding, User-Agent','cache-control':'max-age=120'},'vary'],
 [{'vary':'*','cache-control':'max-age=120'},'vary_star'],
 [{},'freshness_absent'],
 [{'expires':'invalid'},'invalid_expires'],
 [{'cache-control':'max-age=0'},'expired'],
 [{'cache-control':'max-age=60','age':'60'},'expired'],
 [{'expires':'Tue, 08 Dec 2026 19:00:00 GMT'},'expired']
 ];
 for(const [headers,reason] of cases){assert.deepEqual(cacheDecision(h(headers),60,now),{ttl:0,reason});assert.equal(cacheSeconds(h(headers),60,now),0)}
 assert.deepEqual(cacheDecision(h({'cache-control':'public, max-age=120','age':'30'}),60,now),{ttl:60,reason:null});
 assert.deepEqual(cacheDecision(h({'cache-control':'no-store, no-cache','vary':'*'}),60,now),{ttl:0,reason:'no_store'});
});

test('strict freshness parsing rejects malformed and duplicate values',()=>{
 for(const v of ['60abc','-1','1.5','"60x"','60, max-age=90','', '9007199254740992'])assert.equal(cacheDecision(h({'cache-control':'max-age='+v}),60,now).reason,'invalid_max_age');
 assert.equal(cacheDecision(h({'cache-control':'max-age=60,s-maxage=abc'}),60,now).reason,'invalid_s_maxage');
 for(const v of ['0','2026-12-09','Wed, 31 Feb 2026 20:00:00 GMT',''])assert.equal(cacheDecision(h({'expires':v}),60,now).reason,'invalid_expires');
 assert.equal(cacheDecision(h({'cache-control':'max-age=60','age':'abc'}),60,now).reason,'invalid_age');
 assert.equal(cacheDecision(h({'cache-control':'max-age=60','date':'invalid'}),60,now).reason,'invalid_date');
 assert.equal(cacheSeconds(h({'cache-control':'max-age="60"'}),60,now),60);
});
test('heuristic is opt-in and never overrides explicit freshness or restrictions',()=>{
 const off={status:200,publicGet:true,heuristic:false,heuristicTarget:60},on={...off,heuristic:true};
 assert.deepEqual(cacheDecision(h({}),60,now,off),{ttl:0,reason:'heuristic_candidate'});
 assert.deepEqual(cacheDecision(h({}),60,now,on),{ttl:60,reason:null,mode:'heuristic'});
 assert.equal(cacheDecision(h({'age':'20'}),60,now,on).ttl,40);
 for(const headers of [{'cache-control':'no-store'},{'cache-control':'private'},{'cache-control':'no-cache'},{'cache-control':'max-age=0'},{'expires':'0'},{'vary':'Accept-Encoding'},{'set-cookie':'x=y'},{'cache-control':'must-revalidate'},{'cache-control':'max-age=12bad'}])assert.equal(cacheDecision(h(headers),60,now,on).ttl,0);
 assert.equal(cacheDecision(h({}),60,now,{...on,status:201}).ttl,0);
 assert.equal(cacheDecision(h({}),60,now,{...on,publicGet:false}).ttl,0);
 assert.equal(cacheDecision(h({'cache-control':'max-age=15'}),60,now,on).ttl,15);
 assert.equal(cacheDecision(h({}),21600,now,{...on,heuristicTarget:1800}).ttl,1800);
});

test('compact home removes manual ranking controls',()=>{const html=homeMusicShell();assert.match(html,/Vitrolas da vizinhança/);assert.doesNotMatch(html,/Revelar|Top 5|<select/);assert.match(html,/data-scope="friends"/)});
test('recent row escapes data and distinguishes snapshot',()=>{const html=neighborhoodRow({id:1,name:'<script>',shared:true},{track:{artist:'A',name:'<song>',nowPlaying:true},fetchedAt:'2026-12-10T12:00:00Z'});assert.match(html,/Em reprodução na consulta/);assert.match(html,/&lt;song&gt;/);assert.doesNotMatch(html,/<script>/);assert.match(neighborhoodTrackLabel(null),/Sem faixa recente/);assert.equal(neighborhoodTrackLabel({playedAt:1000},null,1060000),'Ouviu há 1 min')});

test('lazy music waits for continuous visibility and only queries once',async()=>{
 const saved={document:globalThis.document,IntersectionObserver:globalThis.IntersectionObserver,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout};
 let observer,timers=new Map(),next=0,posts=0;const listeners=new Map();
 const el=()=>({innerHTML:'',textContent:'',dataset:{},addEventListener(){},removeEventListener(){},setAttribute(){}});
 const links=el(),status=el(),heading=el(),tabs=[{...el(),dataset:{scope:'all'}},{...el(),dataset:{scope:'friends'}}];
 const root={isConnected:true,querySelector(s){return {'#music-home-links':links,'#music-home-status':status,'.neighborhood-title':heading}[s]},querySelectorAll(){return tabs}};
 globalThis.document={hidden:false,addEventListener(k,fn){listeners.set(k,fn)},removeEventListener(k){listeners.delete(k)}};
 globalThis.IntersectionObserver=class{constructor(fn){observer=fn}observe(target){assert.equal(target,root)}disconnect(){}};
 globalThis.setTimeout=(fn,ms)=>{assert.equal(ms,2000);timers.set(++next,fn);return next};
 globalThis.clearTimeout=id=>timers.delete(id);
 const flush=async()=>{await Promise.resolve();await Promise.resolve()};
 const tick=async()=>{const fs=[...timers.values()];timers.clear();for(const fn of fs)fn();await flush()};
 const show=ratio=>observer([{isIntersecting:ratio>0,intersectionRatio:ratio}]);
 let dispose;
 try{
 dispose=mountHomeMusic(root,async(route,data)=>{if(data){posts++;assert.equal(data.mode,'recent-visible-v1');return {enabled:true,items:[]}}return {enabled:true,vitrolas:[{id:1,name:'A',shared:true,revision:'r1'}],cooldownSeconds:0}});
 await flush();assert.equal(posts,0);assert.equal(timers.size,0);
 show(.5);assert.equal(timers.size,1);const firstTimer=[...timers.keys()][0];show(.2);assert.equal([...timers.keys()][0],firstTimer);assert.ok(tuningPhrases.includes(status.textContent));show(0);assert.equal(status.textContent,'');await tick();assert.equal(posts,0);
 show(.5);document.hidden=true;listeners.get('visibilitychange')();await tick();assert.equal(posts,0);
 document.hidden=false;listeners.get('visibilitychange')();await tick();assert.equal(posts,1);assert.equal(status.textContent,'');
 show(0);show(1);await tick();assert.equal(posts,1);
 dispose();dispose=null;assert.equal(timers.size,0);
 }finally{dispose?.();Object.assign(globalThis,saved)}
});

test('all five tuning messages are selectable',()=>{assert.equal(new Set(tuningPhrases).size,5);for(let i=0;i<5;i++)assert.equal(tuningPhrase(()=> (i+.5)/5),tuningPhrases[i]);});

test('cooldown does not permanently suppress the first visible round',async()=>{
 const saved={document:globalThis.document,IntersectionObserver:globalThis.IntersectionObserver,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout};
 let observe,run,delay,posts=0;const links={innerHTML:'',textContent:''},status={textContent:''};const root={isConnected:true,querySelector(s){return s==='#music-home-links'?links:status},querySelectorAll(){return []}};
 globalThis.document={hidden:false,addEventListener(){},removeEventListener(){}};
 globalThis.IntersectionObserver=class{constructor(fn){observe=fn}observe(){}disconnect(){}};
 globalThis.setTimeout=(fn,ms)=>{run=fn;delay=ms;return 1};globalThis.clearTimeout=()=>{run=null};
 let dispose;try{dispose=mountHomeMusic(root,async(route,data)=>{if(data){posts++;return {enabled:true,items:[{id:1,revision:'r1',track:{artist:'A',name:'B',nowPlaying:true},fetchedAt:'2026-12-10T12:00:00Z'}]}}return {enabled:true,vitrolas:[{id:1,name:'A',shared:true,revision:'r1'}],cooldownSeconds:30}});await Promise.resolve();await Promise.resolve();observe([{isIntersecting:true,intersectionRatio:.1}]);assert.ok(delay>2000);assert.match(status.textContent,/intervalo de segurança/);assert.equal(posts,0);run();await Promise.resolve();await Promise.resolve();assert.equal(posts,1);assert.match(links.innerHTML,/A — B/);assert.equal(status.textContent,'')}finally{dispose?.();Object.assign(globalThis,saved)}
});

test('filters retain authorized tracks and discard revoked or replaced links without another POST',async()=>{
 const saved={document:globalThis.document,IntersectionObserver:globalThis.IntersectionObserver,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout};
 let observe,run,posts=0,gets=0,revision='r2',shared=true,resolveMusic;
 const el=scope=>({innerHTML:'',textContent:'',dataset:{scope},addEventListener(k,fn){this[k]=fn},removeEventListener(){},setAttribute(){}});
 const links=el(),status=el(),tabs=[el('all'),el('friends')],root={isConnected:true,querySelector(s){return s==='#music-home-links'?links:status},querySelectorAll(){return tabs}};
 globalThis.document={hidden:false,addEventListener(){},removeEventListener(){}};
 globalThis.IntersectionObserver=class{constructor(fn){observe=fn}observe(){}disconnect(){}};
 globalThis.setTimeout=(fn)=>{run=fn;return 1};globalThis.clearTimeout=()=>{run=null};
 const flush=async()=>{for(let i=0;i<5;i++)await Promise.resolve()};
 const change=async n=>{tabs[n].click({currentTarget:tabs[n]});await flush()};
 let dispose;try{
 dispose=mountHomeMusic(root,async(route,data)=>{if(data){posts++;return new Promise(resolve=>{resolveMusic=resolve})}gets++;assert.equal(route,'musicHome?scope=all');return {enabled:true,vitrolas:[{id:1,name:'Friend',friend:true,shared:true,revision:'r1'},{id:2,name:'Neighbor',friend:false,shared,revision}],cooldownSeconds:0}});
 await flush();observe([{isIntersecting:true,intersectionRatio:.5}]);run();await flush();assert.equal(posts,1);
 await change(1);resolveMusic({enabled:true,items:[{id:1,revision:'r1',track:{artist:'A',name:'First',nowPlaying:true},fetchedAt:'2026-12-10T12:00:00Z'},{id:2,revision:'r2',track:{artist:'B',name:'Second',nowPlaying:true},fetchedAt:'2026-12-10T12:00:00Z'}]});await flush();
 assert.match(links.innerHTML,/A — First/);assert.doesNotMatch(links.innerHTML,/B — Second/);
 await change(0);assert.match(links.innerHTML,/B — Second/);await change(1);await change(0);assert.match(links.innerHTML,/B — Second/);
 revision='new';await change(1);await change(0);assert.doesNotMatch(links.innerHTML,/B — Second/);assert.match(links.innerHTML,/A — First/);
 shared=false;await change(1);await change(0);assert.doesNotMatch(links.innerHTML,/B — Second/);assert.equal(posts,1);assert.ok(gets>1);
 }finally{dispose?.();Object.assign(globalThis,saved)}
});
