import test from 'node:test';
import assert from 'node:assert/strict';
import {eligible,sendCampaignBatch,mailProduction} from '../lib/community-mail.mjs';
test('production gate and preferences',()=>{assert.equal(mailProduction({OURPLACE_ENV:'development'}),false);assert.match(eligible,/mail_release/);assert.match(eligible,/banned_at IS NULL/)});
test('claim and recheck before SMTP',async()=>{let sent=0,states=[];const run=async(sql,args)=>{if(sql.startsWith('SELECT d.campaign'))return [{campaign:1,recipient:2,subject:'Test',body:'Hi'},{campaign:1,recipient:3,subject:'Test',body:'Hi'}];if(sql.includes("state='claimed'"))return [{recipient:args[1]}];if(sql.startsWith('UPDATE users'))return args[0]===2?[{email:'example@example.invalid',unsubscribe_key:'x'}]:[];states.push(args[2]);return []};await sendCampaignBatch({run,send:async()=>{sent++},token:()=>'',unsubscribeUrl:()=>'',postUrl:()=>''});assert.equal(sent,1);assert.equal(states.join(','),'sent,skipped')});
