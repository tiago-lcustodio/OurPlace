import test from 'node:test';
import assert from 'node:assert/strict';
import {memberKey,frequencyEnabled,recordFrequency,historicalEvents} from '../lib/frequency.mjs';
import {frequencyPanel} from '../public/admin-overview.js';
test('pseudonym scoped and stable',()=>{assert.equal(memberKey(1,'secret'),memberKey('1','secret'));assert.notEqual(memberKey(1,'secret'),memberKey(2,'secret'));assert.notEqual(memberKey(1,'secret'),memberKey(1,'different'))});
test('production only',()=>{assert.equal(frequencyEnabled({OURPLACE_ENV:'production',DATABASE_URL:'secret'}),true);assert.equal(frequencyEnabled({OURPLACE_ENV:'dev',DATABASE_URL:'secret'}),false)});
test('daily deduplication and no raw uid',async()=>{let args;await recordFrequency(async(...a)=>{args=a},12,'secret');assert.match(args[0],/ON CONFLICT\(day,member_key\)/);assert.equal(args[1][0],memberKey(12,'secret'))});
test('early period and missing values',()=>{const html=frequencyPanel({daysObserved:2,startDay:'2026-12-12',summary:{daily:1,weekly:2,monthly:2},daily:[{day:'2026-12-12',direct:1,reconstructed:null}],rolling:[]},9);assert.match(html,/Janela incompleta/);assert.match(html,/aguardando 30 dias/);assert.doesNotMatch(html,/style=/)});
