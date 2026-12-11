import test from 'node:test';
import assert from 'node:assert/strict';
import {birthdayWindow} from '../lib/birthdays.mjs';
test('includes today and 30 future civil days across year boundary',()=>{
 const days=birthdayWindow(new Date('2026-12-11T12:00:00Z'));
 assert.equal(days.length,31);assert.equal(days[0].key,'11 de dezembro');assert.equal(days[0].daysUntil,0);assert.equal(days[30].date,'2027-01-10');assert.equal(days[30].daysUntil,30);
});
test('São Paulo midnight is independent of UTC midnight',()=>{
 assert.equal(birthdayWindow(new Date('2026-12-11T02:59:59Z'))[0].date,'2026-12-10');
 assert.equal(birthdayWindow(new Date('2026-12-11T03:00:00Z'))[0].date,'2026-12-11');
});
test('leap day occurs only in actual leap years, no invalid dates',()=>{
 assert.equal(birthdayWindow(new Date('2028-02-28T12:00:00Z'))[1].key,'29 de fevereiro');
 assert.equal(birthdayWindow(new Date('2027-02-28T12:00:00Z'))[1].key,'1 de março');
});
