import test from 'node:test';
import assert from 'node:assert/strict';
import {historyMigration,milestoneEntry,milestoneTitle} from '../lib/history.mjs';
test('seven members precede ten and historical markers are unique',()=>{assert.match(historyMigration,/ARRAY\[7,10,25/);assert.match(historyMigration,/PRIMARY KEY\(scope,subject,threshold\)/);assert.match(historyMigration,/ON CONFLICT DO NOTHING/);assert.equal(milestoneTitle('members',7),'OurPlace alcança 7 membros')});
test('backfilled dates are not represented as exact historical dates',()=>{const e=milestoneEntry({scope:'members',threshold:7,day:'2026-12-10',observed:true});assert.equal(e.observed,true);assert.match(e.body,/data original não está disponível/)});
