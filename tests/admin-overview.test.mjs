import test from 'node:test';
import assert from 'node:assert/strict';
import {overviewQueries,readOverview} from '../lib/admin-overview.mjs';
import {goalProgress,chart,overviewView,progressBar,mailPreferencesPanel,autonomyPanel} from '../public/admin-overview.js';
test('goal is capped visually without changing actual count',()=>{assert.deepEqual(goalProgress(12),{members:12,target:10,percent:100});assert.equal(goalProgress(7).percent,70)});
test('chart escapes labels, exposes table and handles empty rows',()=>{const html=chart('<script>',[{day:'2026-12-11',n:0}],[{key:'n',label:'<label>'}]);assert.doesNotMatch(html,/<script>|<label>/);assert.match(html,/<table>/);assert.match(chart('Test',[],[]),/Sem registros/)});
test('aggregate service only reads database and never claims external uptime or costs',async()=>{
 const fixture={totals:[{members:7}],daily:[{day:'2026-12-11',members:1}],ops:[],music:[{day:'2026-12-11',external_calls:2}],storage:[{bytes:'1048576'}],lastRelease:[]};
 let calls=0;
 const d=await readOverview({q:async sql=>{calls++;const k=Object.keys(overviewQueries).find(k=>overviewQueries[k]===sql);assert.ok(k);return fixture[k]},control:async()=>({enabled:true,daily_limit:2000,minute_limit:30,day_bucket:'2026-12-11',utc_day:'2026-12-11',day_used:2}),configured:()=>true,homeAllowed:()=>true,env:{},version:'0.10.22',now:()=>new Date('2026-12-11T12:00:00Z')});
 assert.equal(calls,6);assert.equal(d.lastfm.dayUsed,2);assert.equal(d.lastfm.today.external_calls,2);
 const html=overviewView(d);assert.match(html,/7 \/ 10 membros/);assert.match(html,/Não coletado/);assert.match(html,/não monitorado/);assert.match(html,/1 MiB/);assert.match(html,/Moderação/);assert.match(html,/Sustentabilidade/);
});

test('native progress renders 39 of 2000 without inline styles and clamps bounds',()=>{const html=progressBar('Last.fm',39/2000*100);assert.match(html,/max="100" value="1.95"/);assert.doesNotMatch(html,/style=/);assert.match(progressBar('Meta',150),/value="100"/);assert.match(progressBar('Meta',-2),/value="0"/);const page=overviewView({timestamp:'2026-12-11T12:00:00Z',totals:{members:7},lastfm:{dailyLimit:2000,dayUsed:39}});assert.match(page,/value="70"/);assert.match(page,/value="1.95"/);assert.match(page,/1,95%/);assert.doesNotMatch(page,/style=/)});

test('mail preferences aggregate counts, percentages and empty states',()=>{const html=mailPreferencesPanel({members:9,release:7,friend:8,scrap:6,testimonial:5,all:4,none:1,any:8});assert.match(html,/7 \/ 9/);assert.match(html,/77,8%/);assert.match(html,/Todas desativadas/);assert.match(html,/entrega ou leitura/);assert.doesNotMatch(html,/style=/);assert.match(mailPreferencesPanel(null),/indisponíveis/);assert.doesNotMatch(mailPreferencesPanel({members:0,release:0,friend:0,scrap:0,testimonial:0,all:0,none:0,any:0}),/NaN|Infinity/);assert.match(overviewQueries.totals,/mail_preferences/)});

test('autonomy distinguishes registered memberships from participation and known invites',()=>{const html=autonomyPanel({autonomy:{founder_invites:8,other_invites:2,memberships:7,community_active:2}});assert.match(html,/20%/);assert.match(html,/Vínculos não equivalem/);assert.match(html,/votos não têm data/);assert.doesNotMatch(html,/style=/);assert.match(autonomyPanel({}),/indisponíveis/)});
