import test from 'node:test';
import assert from 'node:assert/strict';
import {readLastfmReturn} from '../public/integration-return.js';
test('callback in query or fragment',()=>{assert.deepEqual(readLastfmReturn('?state=abc&token=XYZ','#integrations'),{state:'abc',token:'XYZ'});assert.deepEqual(readLastfmReturn('','#integrations/abc/XYZ'),{state:'abc',token:'XYZ'});assert.deepEqual(readLastfmReturn('?state=abc&token=XYZ','#integrations/abc/XYZ'),{state:'abc',token:'XYZ'});assert.equal(readLastfmReturn('','#integrations'),null);assert.deepEqual(readLastfmReturn('?state=abc&token=XYZ','#integrations/other/XYZ'),{invalid:true});assert.deepEqual(readLastfmReturn('?state=abc','#integrations'),{invalid:true})});
