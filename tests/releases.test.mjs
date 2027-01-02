import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateCatalogue, renderCatalogue, renderPublishedReleaseHistory, renderBanner, maintain } from '../scripts/update-versions.mjs';

const current = JSON.parse(readFileSync('releases.json','utf8'));
const copy = () => ({schemaVersion:1, latest:'v1.0.0', versions:[{tag:'v1.0.0',
  status:'supported', summary:'Catalogue test fixture', replacement:null, reason:null}]});

test('current catalogue and README are synchronized with complete version tags', () => {
  assert.equal(maintain(process.cwd(),'check'), current.latest);
  assert.equal(validateCatalogue(current),current);
});

test('catalogue contains only version tables and release notes keep bilingual history', () => {
  const catalogue=renderCatalogue(current);
  const split=text=>text.split(/^## (?:English|Español)\s*$/m);
  const sections=split(catalogue);
  assert.equal(sections.length,3);
  assert.doesNotMatch(catalogue,/Historical obsolete versions|Release history|Cómo se mantienen/);
  const history=renderPublishedReleaseHistory(current);
  for(const entry of current.versions.filter(v=>v.notes)) {
    assert.ok(history.includes(entry.notes.en),entry.tag+' English notes');
    assert.ok(history.includes(entry.notes.es),entry.tag+' Spanish notes');
  }
  for(const entry of current.versions)for(const section of sections.slice(1))assert.ok(section.includes('| '+entry.tag+' |'));
  const guide=split(readFileSync('RELEASING.md','utf8'));
  assert.equal(guide.length,3);
  for(const section of guide.slice(1))for(const workflow of ['Publish version','Legacy support status','Validate on Windows','Validate on Linux','Validate on MacOS','OpenSpec 2.3.0','OpenSpec 2.5.0'])assert.ok(section.includes(workflow),workflow);
});

test('a previous supported tag remains downloadable with its own documentation', () => {
  const data = copy();
  const item = {...data.versions[0],tag:'v9.0.0'};
  data.latest = item.tag;
  data.versions.push(item);
  const rendered = renderCatalogue(data);
  assert.match(rendered,/\| v9\.0\.0 \| \*\*Latest · Supported\*\*/);
  assert.match(rendered,/archive\/refs\/tags\/v1\.0\.0.zip/);
  assert.match(rendered,/blob\/v1\.0\.0\/audit-openspec-drift-guide-es.md/);
  assert.match(rendered,/blob\/v9\.0\.0\/audit-openspec-drift-guide-en.md/);
  assert.ok(renderBanner(data).includes('**v9.0.0**'));
  assert.doesNotMatch(renderBanner(data),/\/archive\/refs\/tags\//);
});

test('obsolete versions lose download links but retain version-specific documentation', () => {
  const data = copy();
  data.latest = 'v9.0.0';
  data.versions.push({...data.versions[0],tag:data.latest});
  Object.assign(data.versions[0],{status:'obsolete',reason:'Replaced by the supported release.',replacement:data.latest});
  const rendered = renderCatalogue(data);
  assert.doesNotMatch(rendered,/archive\/refs\/tags\/v1\.0\.0.zip/);
  assert.match(rendered,/blob\/v1\.0\.0\/README.md/);
  assert.match(rendered,/blob\/v1\.0\.0\/audit-openspec-drift-guide-es.md/);
  assert.match(rendered,/\| v1\.0\.0 \| Obsolete \| Unavailable in this catalogue/);
  assert.match(renderPublishedReleaseHistory(data),/Recommended replacement: \*\*v9\.0\.0\*\*/);
});

test('obsolete latest, missing replacements and duplicate tags are rejected', () => {
  const data = copy();
  data.versions.push({...data.versions[0]});
  assert.throws(() => validateCatalogue(data),/duplicate/);
  const obsolete = copy();
  Object.assign(obsolete.versions[0],{status:'obsolete',reason:'Withdrawn.',replacement:'v9.0.0'});
  assert.throws(() => validateCatalogue(obsolete),/highest supported/);
  const unknown = copy();
  unknown.latest = 'v9.0.0';
  assert.throws(() => validateCatalogue(unknown),/highest supported/);
});

test('latest follows numeric semantic version order', () => {
  const data = copy();
  data.versions.push({...data.versions[0],tag:'v1.9.0'},{...data.versions[0],tag:'v1.10.0'});
  data.latest='v1.10.0';
  validateCatalogue(data);
  const rendered=renderCatalogue(data);
  assert.ok(rendered.indexOf('| v1.10.0 |') < rendered.indexOf('| v1.9.0 |'));
  data.latest='v1.9.0';
  assert.throws(() => validateCatalogue(data),/highest supported/);
});

test('release pages can be prepared before a tag exists but validation requires it', t => {
  const root = mkdtempSync(join(tmpdir(),'release catalogue '));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const clone = join(root,'checkout');
  const proc = spawnSync('git',['clone','--no-hardlinks',process.cwd(),clone],{encoding:'utf8'});
  assert.equal(proc.status,0,proc.stderr);
  const data = structuredClone(current);
  const future = `v${Math.max(...current.versions.map(v => Number(v.tag.slice(1).split('.')[0])))+1}.0.0`;
  data.latest=future;
  data.versions.push({...data.versions[0],tag:data.latest,status:'supported',replacement:null,reason:null});
  writeFileSync(join(clone,'releases.json'),JSON.stringify(data));
  for (const file of ['README.md','audit-openspec-drift-guide-en.md','audit-openspec-drift-guide-es.md'])
    writeFileSync(join(clone,file),readFileSync(file));
  assert.equal(maintain(clone,'render'),data.latest);
  assert.ok(readFileSync(join(clone,'VERSIONS.md'),'utf8').includes('| '+future+' | **Latest · Supported** |'));
  assert.throws(() => maintain(clone,'check'),error => error.message.includes('Missing README.md in tag '+future));
});

test('catalogue edits cannot mark retained releases obsolete',()=>{
  const data=copy();data.latest='v2.0.0';
  data.versions.push({tag:'v2.0.0',status:'supported',summary:'Current release',replacement:null,reason:null});
  for(const tag of ['v1.5.0','v1.5.1','v1.6.0']) {
    const changed=structuredClone(data);changed.versions.push({tag,status:'obsolete',summary:'Forbidden withdrawal',replacement:'v2.0.0',reason:'Should fail'});
    assert.throws(()=>validateCatalogue(changed),/must remain supported and downloadable/);
  }
});
