import test from 'node:test';
import assert from 'node:assert/strict';
import {cacheDecision,cacheSeconds,normalizeMusic,periods,chartKinds} from '../lib/lastfm.mjs';
import {musicShell,musicPeriods,homeMusicShell,weeklyCard,weeklyCarousel,weeklyButtonState,mountHomeMusic} from '../public/vitrola.js';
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

test('weekly home exposes a manual reveal and local directory',()=>{const html=homeMusicShell();assert.match(html,/Vitrolas da semana/);assert.match(html,/Vitrolas disponíveis/);assert.match(html,/Revelar o que estão ouvindo/);assert.match(html,/id="music-reveal" disabled/)});

test('weekly cards reuse vinyl rows and show only authorized playcounts',()=>{const html=weeklyCard({id:'1',name:'<script>',artists:[{name:'A',plays:1},{name:'B',plays:24},{name:'C'}],fetchedAt:'2026-12-10T12:00:00Z'});assert.match(html,/Mais ouvidos na semana/);assert.match(html,/music-row/);assert.match(html,/1 reprodução</);assert.match(html,/24 reproduções/);assert.doesNotMatch(html,/0 reproduções/);assert.doesNotMatch(html,/<script>/)});

test('weekly home describes the single five-artist format',()=>{assert.match(homeMusicShell(),/Até cinco artistas por pessoa nos últimos sete dias, com número de reproduções/)});

test('weekly carousel keeps multiple rankings in one keyboard-accessible region',()=>{const rows=['A','B','C'].map((name,i)=>({id:String(i+1),name,artists:[{name:'Artist',plays:4}],fetchedAt:'2026-12-10T12:00:00Z'}));const html=weeklyCarousel(rows);assert.match(html,/class="weekly-carousel" role="region"/);assert.match(html,/tabindex="0"/);assert.equal((html.match(/class="weekly-card"/g)||[]).length,3);assert.match(html,/Deslize para o lado/)});

test('weekly reveal button distinguishes loading, empty, failure, cooldown and ready',()=>{assert.equal(weeklyButtonState({loading:true}).disabled,true);assert.equal(weeklyButtonState({available:0}).label,'Nenhuma Vitrola autorizada');assert.equal(weeklyButtonState({failed:true}).disabled,false);assert.equal(weeklyButtonState({available:1,cooldownUntil:61000,now:23000}).label,'Nova consulta em 38 s');assert.equal(weeklyButtonState({available:1,cooldownUntil:61000,now:61000}).disabled,false)});
