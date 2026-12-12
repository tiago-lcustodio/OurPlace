import test from 'node:test';
import assert from 'node:assert/strict';
import {homeTips,pickGreeting} from '../public/greetings.js';
test('dicas locais distintas e curtas',()=>{assert.equal(homeTips.length,40);assert.equal(new Set(homeTips).size,40);assert.ok(homeTips.every(t=>typeof t==='string'&&t.length<=160));assert.equal(pickGreeting(homeTips,()=>0),homeTips[0]);assert.equal(pickGreeting(homeTips,()=>.999),homeTips[39])});
