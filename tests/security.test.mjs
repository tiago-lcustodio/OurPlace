import test from 'node:test';
import assert from 'node:assert/strict';
import {hash,verify,password,token} from '../lib/security.mjs';
test('password hashes are salted and verify existing short passwords',()=>{const a=hash('legacy'),b=hash('legacy');assert.notEqual(a,b);assert.ok(verify('legacy',a));assert.ok(!verify('wrong',a));assert.ok(!verify('legacy','invalid'))});
test('new password policy',()=>{assert.throws(()=>password('short'));assert.equal(password('long-password'),'long-password');assert.throws(()=>password('x'.repeat(129)))});
test('session tokens are random 256-bit hex',()=>{const a=token(),b=token();assert.match(a,/^[a-f0-9]{64}$/);assert.notEqual(a,b)});
