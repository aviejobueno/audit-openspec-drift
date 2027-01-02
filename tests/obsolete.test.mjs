import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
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
  // Legacy-only fixture: retain the protected current release and make an old tag available locally.
  const original=JSON.parse(readFileSync(join(checkout,'releases.json'),'utf8'));
  const older='v1.4.0',newer=original.latest;
  Object.assign(original.versions.find(v=>v.tag===older),{status:'supported',replacement:null,reason:null});
  writeFileSync(join(checkout,'releases.json'),JSON.stringify(original,null,2)+'\n');
  maintain(checkout,'render');
  git(checkout,'add','.');
  git(checkout,'-c','user.name=Test maintainer','-c','user.email=test@localhost','commit','-m','Legacy support fixture');
  git(checkout,'push','origin','main');
  return {root,remote,checkout,git,older,newer};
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
  const releaseNotes=git(remote,'show','main:RELEASE_NOTES.md');
  assert.ok(releaseNotes.includes(`# ${older} — Obsolete / Obsoleta`));
  const readme=git(remote,'show','main:README.md');
  for (const heading of ['English','Español']) {
    const text=readme.split(`## ${heading}\n`)[1].split('\n## ')[0];
    assert.ok(text.includes(`**${newer}**`));
    assert.ok(text.includes('/blob/main/VERSIONS.md'));
    assert.ok(!text.includes('/archive/refs/tags/'+older+'.zip'));
  }
  for (const [file,word] of [['audit-openspec-drift-guide-en.md','Historical reasons and replacements'],['audit-openspec-drift-guide-es.md','Las razones históricas']]) {
    const text=git(remote,'show','main:'+file);
    assert.ok(text.includes(word) && text.includes('RELEASE_NOTES.md'));
  }
});

test('protected current releases cannot be retired and keep every public file unchanged',t=>{
  const {checkout,newer,older,git}=fixture(t);
  const before=git(checkout,'rev-parse','HEAD'),catalogue=readFileSync(join(checkout,'releases.json'));
  assert.throws(()=>prepareObsolete(checkout,{version:newer,replacement:older,reason:'Forbidden retirement'}),/protected.*cannot be declared obsolete/);
  assert.equal(git(checkout,'rev-parse','HEAD'),before);assert.equal(git(checkout,'status','--porcelain'),'');
  assert.deepEqual(readFileSync(join(checkout,'releases.json')),catalogue);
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

test('v1.5 releases can be retired while v1.6.0 and later releases stay protected',()=>{
  const data=sample();
  for(const tag of ['v1.5.0','v1.5.1','v1.6.0','v2.0.0']) data.versions.push({tag,status:'supported',summary:'Protected release',replacement:null,reason:null});
  data.latest='v2.0.0';
  for(const version of ['v1.5.0','v1.5.1'])
    assert.equal(obsoleteCatalogue(data,{version,replacement:'v2.0.0',reason:'Retire old release'}).versions.find(item=>item.tag===version).status,'obsolete');
  for(const version of ['v1.6.0','v2.0.0'])
    assert.throws(()=>obsoleteCatalogue(data,{version,replacement:'v1.1.0',reason:'Forbidden'}),/protected.*cannot be declared obsolete/);
});
