import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, cpSync, copyFileSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { canonicalLanguage, englishMessages, validateLocalization } from '../.github/skills/audit-openspec-drift/scripts/localization.mjs';
const skill='.github/skills/audit-openspec-drift';
function fixture(t,language='es-ES',agent='copilot') {
  const root=mkdtempSync(join(tmpdir(),'output language '));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const source=join(root,'source archive'),project=join(root,'application');
  mkdirSync(join(source,'.github/skills'),{recursive:true});
  cpSync(resolve(skill),join(source,skill),{recursive:true});
  copyFileSync(resolve('Install-Skill.mjs'),join(source,'Install-Skill.mjs'));
  mkdirSync(join(source,'.github/prompts'),{recursive:true});
  copyFileSync(resolve('.github/prompts/audit-openspec-drift.prompt.md'),join(source,'.github/prompts/audit-openspec-drift.prompt.md'));
  mkdirSync(join(project,'openspec/specs/access'),{recursive:true});
  const spec='# Access\n\n## Purpose\n\nDescribe access.\n\n## Requirements\n\n### Requirement: Access\nThe system SHALL allow access.\n\n#### Scenario: Access\n- **WHEN** a request arrives\n- **THEN** access is allowed\n';
  writeFileSync(join(project,'openspec/specs/access/spec.md'),spec);
  const version=readFileSync(join(source,skill,'SKILL.md'),'utf8').match(/^  version: "([0-9.]+)"/m)[1];
  const folder={copilot:'.github',codex:'.agents',claude:'.claude'}[agent];
  const destination=join(project,folder,agent==='codex'?'audit-openspec-drift':'skills/audit-openspec-drift');
  const install=(locale=language,extra=[])=>spawnSync(process.execPath,[join(source,'Install-Skill.mjs'),'--project',project,'--release','v'+version,'--agent',agent,...(locale===null?[]:['--language',locale]),...extra],{encoding:'utf8'});
  const git=(...args)=>{const r=spawnSync('git',args,{cwd:project,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim()};
  const initialize=()=>{git('init','-q');git('add','.');git('-c','user.name=Language Test','-c','user.email=language-test@example.invalid','commit','-qm','Baseline')};
  const run=(command,input,...args)=>spawnSync(process.execPath,[join(destination,'scripts/audit.mjs'),command,...args],{cwd:project,encoding:'utf8',input:input && JSON.stringify(input),timeout:90000});
  const task=(command,input,...args)=>{const r=run(command,input,...args);assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout)};
  return {root,project,source,destination,spec,install,git,initialize,run,task};
}
const review=task=>({runToken:task.runToken,batchId:task.batchId,review:'Revisión completa de las reglas; falta evidencia de ejecución.',reverseReview:'Se han revisado las entradas públicas; no se ha demostrado el comportamiento.',findings:[],results:task.entries.map(({id})=>({id,status:'insufficient_evidence',risk:'P2',expected:'La aplicación debe permitir el acceso indicado.',observed:'No se han ejecutado pruebas que permitan concluirlo.',evidence:'Falta evidencia directa de ejecución.',check:'No se ha ejecutado una comprobación.',outcome:'not_run',action:'Preparar una prueba de acceso con una aserción directa.',codeRefs:[],checkRefs:[],proofs:[]}))});

test('every agent install and update requires and persists an explicit valid output language',t=>{
  assert.equal(canonicalLanguage('ES-es'),'es-ES');
  for(const invalid of ['', ' ', 'es_ES', 'Spanish language', '--update'])assert.throws(()=>canonicalLanguage(invalid));
  for(const agent of ['copilot','codex','claude']) {
    const f=fixture(t,'es-ES',agent);
    assert.notEqual(f.install(null).status,0);
    assert.notEqual(f.install('es_ES').status,0);
    assert.equal(existsSync(f.destination),false);
    assert.equal(f.install('es-ES',['--dry-run']).status,0);
    assert.equal(existsSync(f.destination),false);
    let r=f.install();assert.equal(r.status,0,r.stderr);
    const settings=()=>JSON.parse(readFileSync(join(f.destination,'settings.json'),'utf8'));
    assert.equal(settings().outputLanguage,'es-ES');
    const before=readFileSync(join(f.destination,'settings.json'));
    assert.notEqual(f.install(null,['--update']).status,0);
    assert.deepEqual(readFileSync(join(f.destination,'settings.json')),before);
    assert.equal(f.install('fr',['--update','--dry-run']).status,0);
    assert.equal(settings().outputLanguage,'es-ES');
    assert.equal(f.install('fr',['--update']).status,0);
    assert.equal(settings().outputLanguage,'fr');
    assert.equal(readFileSync(join(f.project,'openspec/specs/access/spec.md'),'utf8'),f.spec);
  }
});

test('a complete Spanish audit localizes reports and warnings and pins its language on rebuild',t=>{
  const f=fixture(t);assert.equal(f.install().status,0);f.initialize();
  mkdirSync(join(f.project,'openspec/specs/untracked'),{recursive:true});
  writeFileSync(join(f.project,'openspec/specs/untracked/spec.md'),f.spec);
  let task=f.task('audit',undefined,'--id','spanish');
  assert.equal(task.outputLanguage,'es-ES');assert.ok(task.instruction.includes('outputLanguage=es-ES'));
  const dir=join(f.project,'.audit-openspec-runs/spanish');
  const plan=JSON.parse(readFileSync(join(dir,'plan.json'),'utf8')).data;
  assert.equal(plan.outputLanguage,'es-ES');assert.ok(plan.warnings.some(w=>w.includes('Especificación no versionada excluida')));
  const firstBatch=task.batchId;
  task=f.task('save',review(task),'--id','spanish');assert.equal(task.action,'reconcile');
  task=f.task('save',review(task),'--id','spanish');assert.equal(task.action,'complete');
  for(const [file,title] of [['summary.md','# Auditoría histórica'],['plan.md','# Plan de auditoría'],['coverage.md','# Cobertura'],['remediation.md','# Acciones recomendadas']])assert.ok(readFileSync(join(dir,file),'utf8').startsWith(title),file);
  const batch=readFileSync(join(dir,'batches',firstBatch+'.md'),'utf8');
  assert.ok(batch.includes('## Alcance y limitaciones'));assert.ok(batch.includes('Evidencia insuficiente'));assert.ok(batch.includes('La aplicación debe permitir el acceso'));assert.ok(batch.includes('Access'));
  assert.ok(readFileSync(join(dir,'batches/final-review.md'),'utf8').includes('Revisión entre capacidades'));
  const saved=readFileSync(join(dir,'batches',firstBatch+'.json'));
  assert.equal(f.install('en',['--update']).status,0);
  assert.equal(f.task('status',undefined,'--id','spanish').outputLanguage,'es-ES');
  f.task('rebuild',undefined,'--id','spanish');
  assert.ok(readFileSync(join(dir,'summary.md'),'utf8').startsWith('# Auditoría histórica'));
  assert.deepEqual(readFileSync(join(dir,'batches',firstBatch+'.json')),saved);
  f.git('add','.');f.git('-c','user.name=Language Test','-c','user.email=language-test@example.invalid','commit','-qm','Update installed language');
  assert.equal(f.task('audit',undefined,'--id','english').outputLanguage,'en');
  assert.equal(readFileSync(join(f.project,'openspec/specs/access/spec.md'),'utf8'),f.spec);
});

test('other languages require a complete prepared catalogue and keep it throughout a run',t=>{
  const f=fixture(t,'fr');assert.equal(f.install().status,0);f.initialize();
  const r=f.run('audit',undefined,'--id','french');assert.notEqual(r.status,0);assert.ok(r.stderr.includes('No English fallback'));
  assert.equal(existsSync(join(f.project,'.audit-openspec-runs/french/plan.json')),false);
  const template=f.task('language-template');assert.equal(template.language,'fr');
  // Synthetic French display strings test catalogue plumbing, not linguistic quality.
  const messages=Object.fromEntries(Object.entries(template.messages).map(([id,value])=>{
    const links=[...value.matchAll(/\[[^\]]+\]\(([^)]*)\)/g)];
    let translated=(value.match(/^#+ /)?.[0] || '')+'Texte de test '+id;
    if(links.length)translated+=' '+links.map(m=>'[Texte]('+m[1]+')').join(' · ');
    translated+=' |'.repeat((value.match(/\|/g)||[]).length);
    return [id,translated];
  }));
  const heading=Object.entries(englishMessages()).find(([,v])=>v==='# Historical audit · ')[0];
  messages[heading]='# Audit historique · ';
  const localized={language:'fr',messages};
  const missing=structuredClone(localized);delete missing.messages[heading];
  assert.notEqual(f.run('prepare-language',missing,'--id','french').status,0);
  assert.equal(existsSync(join(f.project,'.audit-openspec-runs/french/localization.json')),false);
  f.task('prepare-language',localized,'--id','french');
  f.task('prepare-language',localized,'--id','french');
  const task=f.task('audit',undefined,'--id','french');assert.equal(task.outputLanguage,'fr');
  assert.ok(readFileSync(join(f.project,'.audit-openspec-runs/french/summary.md'),'utf8').startsWith('# Audit historique'));
  assert.notEqual(f.run('prepare-language',localized,'--id','french').status,0);
});

test('catalogue validation rejects incomplete data, changed languages, markup and changed links',()=>{
  const complete={language:'en',messages:structuredClone(englishMessages())};
  assert.equal(validateLocalization(complete,'en').language,'en');
  const id=Object.entries(complete.messages).find(([,value])=>value.includes('](plan.md)'))[0];
  for(const value of ['<script>run()</script>','[Plan](https://example.com)','## changed heading','line\nbreak']) {
    const changed=structuredClone(complete);changed.messages[id]=value;assert.throws(()=>validateLocalization(changed,'en'));
  }
  assert.throws(()=>validateLocalization(complete,'es'));
});

test('another agent resumes using the run language rather than its own installation setting',t=>{
  const f=fixture(t);assert.equal(f.install().status,0);
  const other=join(f.project,'.agents/audit-openspec-drift');
  mkdirSync(join(f.project,'.agents'),{recursive:true});
  cpSync(f.destination,other,{recursive:true});
  writeFileSync(join(other,'settings.json'),JSON.stringify({schemaVersion:1,outputLanguage:'en'}));
  f.initialize();
  const initial=f.task('audit',undefined,'--id','shared');
  const resumed=spawnSync(process.execPath,[join(other,'scripts/audit.mjs'),'resume','--id','shared'],{cwd:f.project,encoding:'utf8'});
  assert.equal(resumed.status,0,resumed.stderr);
  const task=JSON.parse(resumed.stdout);
  assert.equal(task.batchId,initial.batchId);
  assert.equal(task.outputLanguage,'es-ES');
  assert.ok(task.instruction.includes('outputLanguage=es-ES'));
});

test('preparing a catalogue rejects a dirty Git baseline before creating output artifacts',t=>{
  const f=fixture(t,'fr');assert.equal(f.install().status,0);f.initialize();
  const before=f.spec+'\nLocal work\n';
  writeFileSync(join(f.project,'openspec/specs/access/spec.md'),before);
  const template=f.task('language-template');
  const result=f.run('prepare-language',template,'--id','blocked');
  assert.notEqual(result.status,0);
  assert.ok(result.stderr.includes('clean branch'));
  assert.equal(existsSync(join(f.project,'.audit-openspec-runs')),false);
  assert.equal(readFileSync(join(f.project,'openspec/specs/access/spec.md'),'utf8'),before);
});
