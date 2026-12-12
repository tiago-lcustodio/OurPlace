import test from 'node:test';
import assert from 'node:assert/strict';
import {greetingGroups,slogans,receptions,pickGreeting,personalize} from '../public/greetings.js';
test('300 unique greetings in eight categories and 50 personalized receptions',()=>{
 assert.equal(Object.keys(greetingGroups).length,8);
 assert.ok(Object.values(greetingGroups).every(x=>x.length>=25));
 assert.equal(slogans.length,300);
 assert.equal(new Set(slogans.map(x=>JSON.stringify(x))).size,300);
 assert.equal(receptions.length,50);
 assert.equal(new Set(receptions.map(x=>JSON.stringify(x))).size,50);
 assert.ok(receptions.every(x=>x[0].includes('{nome}')));
});
test('random selection boundaries and literal name substitution',()=>{
 assert.equal(pickGreeting(slogans,()=>0),slogans[0]);
 assert.equal(pickGreeting(slogans,()=>0.999999),slogans.at(-1));
 assert.equal(personalize(receptions[0],'Tiago')[0],'Olá, Tiago!');
 assert.equal(personalize(receptions[0],'$&')[0],'Olá, $&!');
});

test('editorial language avoids diminutive branding',()=>{assert.ok([...slogans.flat(),...receptions.flat()].every(t=>!/cantinho/i.test(t)))})
