import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { allowedVersions, prepare, publish, updateReleaseText, addReleaseNotes } from '../scripts/publish-version.mjs';

const current = JSON.parse(readFileSync('releases.json','utf8'));
const highest = current.versions.map(v => v.tag).sort((a,b) => {
  const x=a.slice(1).split('.').map(Number), y=b.slice(1).split('.').map(Number);
  return y[0]-x[0] || y[1]-x[1] || y[2]-x[2];
})[0];
const next = allowedVersions(highest)[1];
const notes={notesEn:'Corrected behavior. Update using guide steps 2 and 3.',notesEs:'Comportamiento corregido. Actualiza con los pasos 2 y 3 de la guía.'};
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(),'publish version '));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const remote=join(root,'remote.git'), checkout=join(root,'checkout');
  const git=(cwd,...args) => {
    const r=spawnSync('git',args,{cwd,encoding:'utf8'});
    assert.equal(r.status,0,r.stderr);
    return r.stdout.trim();
  };
  git(root,'clone','--bare','--no-hardlinks',process.cwd(),remote);
  const snapshot = git(process.cwd(),'rev-parse','HEAD');
  git(remote,'update-ref','refs/heads/main',snapshot);
  git(remote,'symbolic-ref','HEAD','refs/heads/main');
  git(root,'clone','--no-hardlinks',remote,checkout);
  // Include staged source changes so fixture validity does not depend on a prior commit.
  const tracked = git(process.cwd(),'ls-files','-z').split('\0').filter(Boolean);
  for (const file of tracked) {
    mkdirSync(dirname(join(checkout,file)),{recursive:true});
    copyFileSync(join(process.cwd(),file),join(checkout,file));
  }
  git(checkout,'add','.');
  const diff = spawnSync('git',['diff','--cached','--quiet'],{cwd:checkout});
  if (diff.status === 1) {
    git(checkout,'-c','user.name=Test maintainer','-c','user.email=test@localhost','commit','-m','Test source snapshot');
    git(checkout,'push','origin','main');
  } else assert.equal(diff.status,0);

  return {root,remote,checkout,git};
}

test('release selection implements exactly major, minor and patch increments', () => {
  assert.deepEqual(allowedVersions('v2.3.4'),['v3.0.0','v2.4.0','v2.3.5']);
  assert.throws(() => allowedVersions('v01.0.0'),/Invalid/);
});

test('preparation preserves old documentation and publishes main and its new tag together', t => {
  const {checkout,remote,git}=fixture(t);
  const previous=git(remote,'show',current.latest+':audit-openspec-drift-guide-es.md');
  const state=prepare(checkout,{...notes,version:next,summary:'Automated release test'});
  assert.equal(git(remote,'rev-parse','main'),state.base,'prepare must not publish');
  assert.equal(git(checkout,'rev-parse',next+'^{commit}'),state.commit);
  const data=JSON.parse(readFileSync(join(checkout,'releases.json'),'utf8'));
  assert.equal(data.latest,next);
  assert.equal(data.versions.find(v=>v.tag===current.latest).status,'supported');
  for(const lang of ['en','es']) {
    const document=readFileSync(join(checkout,'audit-openspec-drift-guide-'+lang+'.md'),'utf8');
    const original=readFileSync('audit-openspec-drift-guide-'+lang+'.md','utf8').match(/<!-- release-history:start -->([\s\S]*?)<!-- release-history:end -->/)[1].trim();
    assert.ok(document.includes(original),'Historical notes must remain byte-for-byte unchanged.');
    assert.ok(document.includes('### '+next));
  }
  assert.ok(readFileSync(join(checkout,'VERSIONS.md'),'utf8').includes('/archive/refs/tags/'+current.latest+'.zip'));
  assert.match(readFileSync(join(checkout,'VERSIONS.md'),'utf8'),new RegExp(next.replaceAll('.','\\.')));
  assert.ok(readFileSync(join(checkout,'audit-openspec-drift-guide-en.md'),'utf8').includes("$Release = '"+next+"'"));
  assert.equal(publish(checkout).commit,state.commit);
  assert.equal(git(remote,'rev-parse','main'),state.commit);
  assert.equal(git(remote,'rev-parse',next+'^{commit}'),state.commit);
  const document=git(remote,'show',next+':README.md');
  const english=document.split('## English\n')[1].split('## Español\n')[0];
  const spanish=document.split('## Español\n')[1];
  for (const [section,guide] of [[english,'audit-openspec-drift-guide-en.md'],[spanish,'audit-openspec-drift-guide-es.md']]) {
    assert.ok(section.includes(`**${next}**`));
    assert.ok(section.includes(`](${guide}#1-`),'Installation must lead to the relevant guide.');
    assert.doesNotMatch(section,/```|Install-Skill\.|\/archive\/refs\/tags\//);
  }
  assert.equal(git(remote,'show',current.latest+':audit-openspec-drift-guide-es.md'),previous);
});

test('dirty checkouts, existing releases and invalid input cannot prepare a release', t => {
  const {checkout}=fixture(t);
  assert.throws(() => prepare(checkout,{...notes,version:current.latest,summary:'Duplicate'}),/already exists/);
  assert.throws(() => prepare(checkout,{...notes,version:next,summary:'bad\nsummary'}),/one-line/);
  assert.throws(() => prepare(checkout,{...notes,version:'v999.999.999',summary:'Skipped versions'}),/next major/);
  writeFileSync(join(checkout,'local-edit.txt'),'Keep this edit');
  assert.throws(() => prepare(checkout,{...notes,version:next,summary:'Dirty'}),/clean/);
  assert.equal(readFileSync(join(checkout,'local-edit.txt'),'utf8'),'Keep this edit');
});

test('a concurrent main commit rejects the whole push and leaves no remote release tag', t => {
  const {root,remote,checkout,git}=fixture(t);
  prepare(checkout,{...notes,version:next,summary:'Competing release'});
  const competing=join(root,'competing checkout');
  git(root,'clone','--no-hardlinks',remote,competing);
  writeFileSync(join(competing,'concurrent.txt'),'Another maintainer');
  git(competing,'add','.');
  git(competing,'-c','user.name=Test maintainer','-c','user.email=test@localhost','commit','-m','Concurrent main change');
  git(competing,'push','origin','main');
  const expected=git(remote,'rev-parse','main');
  assert.throws(() => publish(checkout),/failed/);
  assert.equal(git(remote,'rev-parse','main'),expected);
  const missing=spawnSync('git',['show-ref','--verify','--quiet','refs/tags/'+next],{cwd:remote});
  assert.equal(missing.status,1);
});

test('release history and retention policy keep their original version numbers',()=>{
  const source='Current v1.5.0; unrelated v1x5x0\n<!-- release-policy:start -->From v1.5.0 onward<!-- release-policy:end -->\n<!-- release-history:start -->\n### v1.5.0\nOriginal behavior.\n<!-- release-history:end -->';
  const updated=updateReleaseText(source,'1.5.0','v1.5.1');
  assert.ok(updated.startsWith('Current v1.5.1; unrelated v1x5x0'));
  assert.ok(updated.includes('From v1.5.0 onward'));
  const withNotes=addReleaseNotes(updated,'v1.5.1','Fix a demonstrated fault.');
  assert.ok(withNotes.includes('### v1.5.0\nOriginal behavior.'));
  assert.ok(withNotes.includes('### v1.5.1\n\nFix a demonstrated fault.'));
  assert.throws(()=>addReleaseNotes(withNotes,'v1.5.1','Duplicate'),/already exist/);
});
test('missing bilingual notes fail before any release files change',t=>{
  const {checkout,git}=fixture(t),before=git(checkout,'rev-parse','HEAD');
  const catalogue=readFileSync(join(checkout,'releases.json'));
  assert.throws(()=>prepare(checkout,{version:next,summary:'Missing translation',notesEn:'English only'}),/English and Spanish release notes/);
  assert.equal(git(checkout,'rev-parse','HEAD'),before);
  assert.equal(git(checkout,'status','--porcelain'),'');
  assert.deepEqual(readFileSync(join(checkout,'releases.json')),catalogue);
});
