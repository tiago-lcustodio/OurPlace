import test from 'node:test';
import assert from 'node:assert/strict';
import {release,releases,releaseTitle,releaseBody,emailBody,editorialAlias,historicalVersion} from '../lib/release.mjs';
test('manifesto atual e aliases históricos',()=>{
 assert.equal(release.version,'0.10.10');assert.equal(release.kind,'minor');
 assert.equal(new Set(releases.map(r=>r.version)).size,releases.length);
 assert.ok(releases.slice(0,3).every(r=>r.historical));
 assert.equal(releaseTitle(release),'OurPlace v0.10.10 — Memórias ilustradas e navegação administrativa');
 assert.match(releaseBody(release),/Administração$/);
});
test('email maior inclui todas as menores desde a maior anterior',()=>{
 const body=emailBody(releases.find(r=>r.version==='0.8.0'));
 assert.match(body,/Minha Vitrola/);assert.match(body,/v0\.7\.1/);assert.match(body,/v0\.7\.2/);assert.match(body,/v0\.7\.3/);assert.doesNotMatch(body,/Primeiro lançamento privado/);
 assert.throws(()=>emailBody(releases.find(r=>r.version==='0.7.3')));assert.match(emailBody(releases.find(r=>r.version==='0.9.0')),/v0\.8\.1/);assert.match(emailBody(releases.find(r=>r.version==='0.10.0')),/v0\.9\.1/);assert.throws(()=>emailBody(release));
});
test('aliases preservam texto e não alteram comunicados temáticos',()=>{
 assert.equal(editorialAlias('OurPlace v0.6.1 — Refinamentos institucionais e melhorias de usabilidade\nTexto'),'OurPlace v0.7.1 — Refinamentos institucionais e melhorias de usabilidade\nTexto');
 assert.equal(historicalVersion('OurPlace v0.6.1 — melhorias e correções'),'0.7.0');
 assert.equal(historicalVersion('OurPlace v0.6 — Lançamento'),'0.6.0');
 assert.equal(editorialAlias('Segurança, privacidade e transparência\nTexto'),'Segurança, privacidade e transparência\nTexto');
});
