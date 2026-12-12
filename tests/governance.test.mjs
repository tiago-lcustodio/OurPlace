import test from 'node:test';
import assert from 'node:assert/strict';
import {TERMS_VERSION,adultAge,acceptedTerms,termsRequired,allowedRestrictedRoutes} from '../lib/governance.mjs';
test('adult only',()=>{assert.equal(adultAge(17),false);assert.equal(adultAge(18),true);assert.equal(adultAge(''),false);assert.equal(adultAge(18.5),false)});
test('current explicit declarations required',()=>{const d={terms:'on',adult:'on',identity:'on',terms_version:TERMS_VERSION};assert.equal(acceptedTerms(d),true);assert.equal(acceptedTerms({...d,adult:'off'}),false);assert.equal(acceptedTerms({...d,terms_version:'old'}),false);assert.equal(termsRequired({terms_version:null}),true);assert.equal(termsRequired({terms_version:TERMS_VERSION}),false)});
test('restricted account can appeal or delete, cannot post',()=>{assert.ok(allowedRestrictedRoutes.includes('appeal'));assert.ok(allowedRestrictedRoutes.includes('deleteAccount'));assert.equal(allowedRestrictedRoutes.includes('scraps'),false)});
