import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,cpSync,copyFileSync,readFileSync,writeFileSync,rmSync,existsSync,readdirSync,unlinkSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
function fixture(t) {
  const root=mkdtempSync(join(tmpdir(),'bounded audits '));t.after(()=>rmSync(root,{recursive:true,force:true}));
  const source=join(root,'source'),project=join(root,'application');
  mkdirSync(join(source,'.github'),{recursive:true});cpSync(resolve('.github/skills'),join(source,'.github/skills'),{recursive:true});cpSync(resolve('.github/prompts'),join(source,'.github/prompts'),{recursive:true});copyFileSync(resolve('Install-Skill.mjs'),join(source,'Install-Skill.mjs'));
  const spec=name=>`# ${name}\n\n## Purpose\n\nDescribe ${name}.\n\n## Requirements\n\n### Requirement: ${name}\nThe system SHALL allow access.\n\n#### Scenario: ${name}\n- **WHEN** a request arrives\n- **THEN** access is allowed\n`;
  const files={'openspec/specs/access/spec.md':spec('Access'),'openspec/specs/unrelated/spec.md':spec('Unrelated'),'openspec/changes/add-switch/proposal.md':'# Tenant switch\n\nDescribe the intended switch.\n','openspec/changes/add-switch/specs/access/spec.md':spec('New access').replace('## Requirements','## ADDED Requirements'),'src/app.js':'export const access = true;\n'};
  for(const [name,text] of Object.entries(files)){const path=join(project,name);mkdirSync(join(path,'..'),{recursive:true});writeFileSync(path,text);}
  const version=readFileSync(join(source,'.github/skills/audit-openspec-drift/SKILL.md'),'utf8').match(/^  version: "([0-9.]+)"/m)[1];
  const installed=spawnSync(process.execPath,[join(source,'Install-Skill.mjs'),'--project',project,'--release','v'+version,'--agent','copilot','--language','es'],{encoding:'utf8'});assert.equal(installed.status,0,installed.stderr);
  const git=(...args)=>{const r=spawnSync('git',args,{cwd:project,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim()};git('init','-q');git('add','.');git('-c','user.name=Scoped Test','-c','user.email=scoped-test@example.invalid','commit','-qm','Baseline');
  const controller=join(project,'.github/skills/audit-openspec-drift/scripts/audit.mjs');
  const run=(command,args=[],input)=>spawnSync(process.execPath,[controller,command,...args],{cwd:project,encoding:'utf8',input:input && JSON.stringify(input),timeout:90000});
  const task=(command,args=[],input)=>{const r=run(command,args,input);assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout)};
  return {project,files,git,run,task};
}
function review(task){return {runToken:task.runToken,batchId:task.batchId,review:'Revisión del alcance solicitado; faltan pruebas directas.',reverseReview:'Se ha contrastado el alcance elegido, sin ampliar la auditoría.',findings:[],results:task.entries.map(({id})=>({id,status:'insufficient_evidence',risk:'P2',expected:'Se debe cumplir la obligación indicada.',observed:'No se ha demostrado el comportamiento.',check:'No se ha ejecutado una prueba directa.',evidence:'Falta evidencia de ejecución.',outcome:'not_run',action:'Preparar una comprobación directa de esta obligación.',codeRefs:[],checkRefs:[],proofs:[]}))};}
function snapshot(dir){return Object.fromEntries(readdirSync(dir,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>{const file=join(e.parentPath||e.path,e.name);return [file,readFileSync(file).toString('base64')]}));}
for(const [kind,target] of [['spec','access'],['change','add-switch']])test(kind+' audits write localized Markdown only for the selected target and preserve previous runs',t=>{
  const f=fixture(t),selector=['--'+kind,target];
  let task=f.task('audit',selector),id=task.id,dir=task.reports;
  assert.equal(task.scope.type,kind);assert.equal(task.outputLanguage,'es');assert.ok(dir.endsWith(join(kind==='spec'?'specs':'changes',target,id)));assert.deepEqual(task.controllerArgs,['--id',id,'--'+kind,task.scope.path]);
  const plan=JSON.parse(readFileSync(join(dir,'plan.json'),'utf8')).data;
  assert.ok(plan.batches.every(b=>!b.path || b.path.startsWith(kind==='spec'?'openspec/specs/access/':'openspec/changes/add-switch/')));
  assert.equal(plan.documents,kind==='spec'?1:2);
  const original=readFileSync(join(dir,'report.md'),'utf8');assert.ok(original.startsWith(kind==='spec'?'# Auditoría de la especificación':'# Auditoría del cambio'));
  const before=snapshot(dir);f.task('status',task.controllerArgs);assert.deepEqual(snapshot(dir),before);
  while(task.action!=='complete')task=f.task('save',task.controllerArgs,review(task));
  assert.equal(task.scope.type,kind);assert.equal(task.partialCoverage,true);
  const done=readFileSync(join(dir,'report.md'),'utf8');assert.ok(done.includes('Lotes completados con cobertura parcial'));assert.ok(done.includes('Revisión del alcance solicitado'));
  assert.notEqual(f.run('audit',[...selector,'--id',id]).status,0);
  const next=f.task('audit',selector);assert.notEqual(next.id,id);assert.equal(readFileSync(join(dir,'report.md'),'utf8'),done);
  f.task('rebuild',['--id',id,...selector]);assert.equal(readFileSync(join(dir,'report.md'),'utf8'),done);
  for(const [name,text] of Object.entries(f.files))assert.equal(readFileSync(join(f.project,name),'utf8'),text);
  assert.equal(f.git('status','--porcelain','--untracked-files=no'),'');
});
test('scoped resume can restore a deleted selected spec before reading it',t=>{
  const f=fixture(t),task=f.task('audit',['--spec','access','--id','restore']);
  unlinkSync(join(f.project,'openspec/specs/access/spec.md'));
  const first=f.run('resume',task.controllerArgs);assert.notEqual(first.status,0);assert.ok(first.stderr.includes('restored'),first.stderr);
  assert.equal(readFileSync(join(f.project,'openspec/specs/access/spec.md'),'utf8'),f.files['openspec/specs/access/spec.md']);
  assert.equal(f.task('resume',task.controllerArgs).batchId,task.batchId);
});
test('scope traversal, mixed selectors and untracked targets fail without report contents',t=>{
  const f=fixture(t);
  for(const args of [['--spec','../src/app.js'],['--spec','access','--change','add-switch'],['--change','archive'],['--spec','missing']])assert.notEqual(f.run('audit',args).status,0);
  mkdirSync(join(f.project,'openspec/specs/untracked'),{recursive:true});writeFileSync(join(f.project,'openspec/specs/untracked/spec.md'),'# Not committed\n');
  const result=f.run('audit',['--spec','untracked','--id','blocked']);assert.notEqual(result.status,0);assert.ok(result.stderr.includes('tracked by Git'));
  assert.equal(existsSync(join(f.project,'.audit-openspec-runs/specs/untracked/blocked/report.md')),false);
  assert.equal(f.git('status','--porcelain','--untracked-files=no'),'');
});
