import test from 'node:test';
import assert from 'node:assert/strict';
import {cacheDecision,cacheSeconds,normalizeMusic,periods,chartKinds} from '../lib/lastfm.mjs';
import {musicShell,musicPeriods} from '../public/vitrola.js';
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
 [{},'no_freshness'],
 [{'expires':'invalid'},'no_freshness'],
 [{'cache-control':'max-age=0'},'expired'],
 [{'cache-control':'max-age=60','age':'60'},'expired'],
 [{'expires':'Tue, 08 Dec 2026 19:00:00 GMT'},'expired']
 ];
 for(const [headers,reason] of cases){assert.deepEqual(cacheDecision(h(headers),60,now),{ttl:0,reason});assert.equal(cacheSeconds(h(headers),60,now),0)}
 assert.deepEqual(cacheDecision(h({'cache-control':'public, max-age=120','age':'30'}),60,now),{ttl:60,reason:null});
 assert.deepEqual(cacheDecision(h({'cache-control':'no-store, no-cache','vary':'*'}),60,now),{ttl:0,reason:'no_store'});
});
