import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { prepare as prepareRelease, publish as publishRelease, allowedVersions } from '../scripts/publish-version.mjs';
import { obsoleteCatalogue, prepareObsolete, publishObsolete } from '../scripts/obsolete-version.mjs';
import { maintain, renderCatalogue, renderBanner } from '../scripts/update-versions.mjs';

const sample = () => ({schemaVersion:1,latest:'v1.1.0',versions:['v1.0.0','v1.0.1','v1.1.0'].map(tag =>
  ({tag,status:'supported',summary:'Test fixture',replacement:null,reason:null}))});
function fixture(t) {
  const root=mkdtempSync(join(tmpdir(),'obsolete version '));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const remote=join(root,'remote.git'), checkout=join(root,'checkout');
  const git=(cwd,...args) => {
    const r=spawnSync('git',args,{cwd,encoding:'utf8'});
    assert.equal(r.status,0,r.stderr);
    return r.stdout.trim();
  };
  git(root,'clone','--bare','--no-hardlinks',process.cwd(),remote);
  git(remote,'update-ref','refs/heads/main',git(process.cwd(),'rev-parse','HEAD'));
  git(remote,'symbolic-ref','HEAD','refs/heads/main');
  git(root,'clone','--no-hardlinks',remote,checkout);
  for (const file of git(process.cwd(),'ls-files','-z').split('\0').filter(Boolean)) {
    mkdirSync(dirname(join(checkout,file)),{recursive:true});
    copyFileSync(join(process.cwd(),file),join(checkout,file));
  }
  git(checkout,'add','.');
  const diff=spawnSync('git',['diff','--cached','--quiet'],{cwd:checkout});
  if(diff.status===1) {
    git(checkout,'-c','user.name=Test maintainer','-c','user.email=test@localhost','commit','-m','Test source snapshot');
    git(checkout,'push','origin','main');
  } else assert.equal(diff.status,0);
  const original=JSON.parse(readFileSync(join(checkout,'releases.json'),'utf8'));
  const highest=original.versions.map(v => v.tag).sort((a,b) => {
    const x=a.slice(1).split('.').map(Number),y=b.slice(1).split('.').map(Number);
    return y[0]-x[0] || y[1]-x[1] || y[2]-x[2];
  })[0];
  const extra=allowedVersions(highest)[1];
  // Provide two supported versions even when the real catalogue has only one.
  prepareRelease(checkout,{version:extra,summary:'Private test release'});
  publishRelease(checkout);
  return {root,remote,checkout,git,older:original.latest,newer:extra};
}

test('obsoleting the latest selects the highest remaining supported version and preserves notices', () => {
  const data=sample();
  Object.assign(data.versions[0],{status:'obsolete',replacement:'v1.1.0',reason:'Earlier test reason'});
  const result=obsoleteCatalogue(data,{version:'v1.1.0',replacement:'v1.0.1',reason:'Withdraw this test version'});
  assert.equal(result.latest,'v1.0.1');
  assert.equal(result.versions[0].replacement,'v1.0.1');
  assert.equal(result.versions[0].reason,'Earlier test reason');
  assert.equal(data.versions[2].status,'supported','The input must stay unchanged.');
  const page=renderCatalogue(result);
  assert.doesNotMatch(page,/archive\/refs\/tags\/v1\.1\.0.zip/);
  assert.match(page,/blob\/v1\.1\.0\/audit-openspec-drift-guide-es.md/);
  assert.match(renderBanner(result,'v1.1.0'),/which is obsolete/);
  assert.doesNotMatch(renderBanner(result,'v1.1.0'),/archive\/refs\/tags\/v1\.1\.0.zip/);
});

test('unknown versions, self replacements, obsolete replacements and missing reasons are rejected', () => {
  const data=sample();
  const valid={version:'v1.0.0',replacement:'v1.1.0',reason:'Test reason'};
  assert.throws(() => obsoleteCatalogue(data,{...valid,version:'v9.0.0'}),/not in/);
  assert.throws(() => obsoleteCatalogue(data,{...valid,replacement:valid.version}),/different/);
  assert.throws(() => obsoleteCatalogue(data,{...valid,reason:' '}),/one-line/);
  const first=obsoleteCatalogue(data,valid);
  assert.throws(() => obsoleteCatalogue(first,valid),/already obsolete/);
  assert.throws(() => obsoleteCatalogue(first,{version:'v1.0.1',replacement:'v1.0.0',reason:'Test'}),/remain supported/);
});

test('status preparation is local and publication preserves every tag and both tagged guides', t => {
  const {checkout,remote,git,older,newer}=fixture(t);
  const tagRefs=git(remote,'for-each-ref','--format=%(refname) %(objectname)','refs/tags');
  const docs=['README.md','audit-openspec-drift-guide-en.md','audit-openspec-drift-guide-es.md'];
  const before=docs.map(path => git(remote,'show',older+':'+path));
  const state=prepareObsolete(checkout,{version:older,replacement:newer,reason:'Private obsolescence test'});
  assert.equal(git(remote,'rev-parse','main'),state.base,'A dry run must not publish.');
  assert.equal(JSON.parse(git(remote,'show','main:releases.json')).versions.find(v=>v.tag===older).status,'supported');
  assert.equal(publishObsolete(checkout).commit,state.commit);
  assert.equal(git(remote,'for-each-ref','--format=%(refname) %(objectname)','refs/tags'),tagRefs);
  assert.deepEqual(docs.map(path => git(remote,'show',older+':'+path)),before);
  const data=JSON.parse(git(remote,'show','main:releases.json'));
  assert.equal(data.versions.find(v=>v.tag===older).status,'obsolete');
  const page=git(remote,'show','main:VERSIONS.md');
  assert.ok(!page.includes('/archive/refs/tags/'+older+'.zip'));
  assert.ok(page.includes('/blob/'+older+'/audit-openspec-drift-guide-en.md'));
  const readme=git(remote,'show','main:README.md');
  for (const heading of ['English','Español']) {
    const text=readme.split(`## ${heading}\n`)[1].split('\n## ')[0];
    assert.ok(text.includes(`**${newer}**`));
    assert.ok(text.includes('/blob/main/VERSIONS.md'));
    assert.ok(!text.includes('/archive/refs/tags/'+older+'.zip'));
  }
  for (const [file,word] of [['audit-openspec-drift-guide-en.md','is obsolete'],['audit-openspec-drift-guide-es.md','está obsoleta']]) {
    const text=git(remote,'show','main:'+file);
    assert.ok(text.includes(`**${older} ${word}.**`) && text.includes(newer));
  }
});

test('retiring the latest warns about this checkout and keeps the catalogue valid', t => {
  const {checkout,newer,older}=fixture(t);
  prepareObsolete(checkout,{version:newer,replacement:older,reason:'Private latest rollback test'});
  assert.equal(maintain(checkout,'check'),older);
  for (const [file,word,block] of [['audit-openspec-drift-guide-en.md','is obsolete','obsolete-notices'],['audit-openspec-drift-guide-es.md','está obsoleta','obsolete-notices']]) {
    const document = readFileSync(join(checkout,file),'utf8');
    const section = document.split(`<!-- ${block}:start -->`)[1].split(`<!-- ${block}:end -->`)[0];
    assert.ok(section.includes(newer) && section.includes(older) && section.includes(word));
  }
  const banner=readFileSync(join(checkout,'README.md'),'utf8');
  assert.ok(banner.includes('**'+newer+'**, which is obsolete'));
  assert.ok(!banner.includes('/archive/refs/tags/'+newer+'.zip'));
  const spanish=banner.split('## Español\n')[1];
  assert.ok(spanish.includes(`**${newer}**, que está obsoleta`));
  assert.ok(spanish.includes(`Versión recomendada: **${older}**.`));
});

test('a concurrent main change rejects publication without changing tags or public support status', t => {
  const {root,checkout,remote,git,older,newer}=fixture(t);
  const tags=git(remote,'for-each-ref','--format=%(refname) %(objectname)','refs/tags');
  prepareObsolete(checkout,{version:older,replacement:newer,reason:'Private concurrency test'});
  const other=join(root,'other checkout');
  git(root,'clone','--no-hardlinks',remote,other);
  writeFileSync(join(other,'other.txt'),'Concurrent change');
  git(other,'add','.');
  git(other,'-c','user.name=Test maintainer','-c','user.email=test@localhost','commit','-m','Concurrent change');
  git(other,'push','origin','main');
  const expected=git(remote,'rev-parse','main');
  assert.throws(() => publishObsolete(checkout),/failed/);
  assert.equal(git(remote,'rev-parse','main'),expected);
  assert.equal(git(remote,'for-each-ref','--format=%(refname) %(objectname)','refs/tags'),tags);
  assert.equal(JSON.parse(git(remote,'show','main:releases.json')).versions.find(v=>v.tag===older).status,'supported');
});

test('dirty worktrees and changed local tags block an unreviewed status publication', t => {
  const {checkout,remote,git,older,newer}=fixture(t);
  writeFileSync(join(checkout,'local-edit.txt'),'Keep this edit');
  assert.throws(() => prepareObsolete(checkout,{version:older,replacement:newer,reason:'Test'}),/clean/);
  assert.equal(readFileSync(join(checkout,'local-edit.txt'),'utf8'),'Keep this edit');
  rmSync(join(checkout,'local-edit.txt'));
  prepareObsolete(checkout,{version:older,replacement:newer,reason:'Private guard test'});
  git(checkout,'tag','local-marker');
  assert.throws(() => publishObsolete(checkout),/Tag references changed/);
  assert.equal(JSON.parse(git(remote,'show','main:releases.json')).versions.find(v=>v.tag===older).status,'supported');
});
