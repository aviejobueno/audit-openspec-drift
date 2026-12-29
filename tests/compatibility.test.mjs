import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, delimiter } from 'node:path';
import { spawnSync } from 'node:child_process';
import { requireSupportedVersion, validateCliOutput } from '../.github/skills/audit-openspec-drift/scripts/plan.mjs';

const controller=resolve('.github/skills/audit-openspec-drift/scripts/audit.mjs');
test('requires stable SemVer >= 2.3.0 without an artificial upper limit',()=>{
  for(const version of ['2.3.0','2.3.1','2.5.0','3.0.0','20.0.0','2.3.0+build.7']) assert.equal(requireSupportedVersion(version),version);
  for(const version of ['0.9.9','1.99.99','2.2.99']) assert.throws(()=>requireSupportedVersion(version),/Minimum required version: 2\.3\.0/);
  for(const version of ['2.3.0-rc.1','3.0.0-beta.1','v2.3.0','2.3','02.3.0','garbage']) assert.throws(()=>requireSupportedVersion(version),/stable semantic version/);
});
test('checks only consumed JSON fields and permits compatible additions',()=>{
  const root={path:'/example'};
  assert.doesNotThrow(()=>validateCliOutput('9.0.0',['list','--specs'],{root,specs:[],newField:true}));
  for(const [args,value] of [
    [['context'],{root:null}], [['list','--specs'],{root,specs:[{id:'access',requirementCount:'1'}]}],
    [['list'],{root,changes:[{id:'renamed'}]}], [['list','--archived'],{root,changes:{}}],
    [['validate','--all','--strict'],{root,items:[{id:'access',type:'spec',valid:'true'}]}],
    [['show','access','--type','spec'],{root,id:'access',requirements:[{name:'Access',scenarios:[{}]}]}]
  ]) assert.throws(()=>validateCliOutput('9.0.0',args,value),/OpenSpec 9\.0\.0 is incompatible.*required CLI contract/);
});
function fixture(t) {
  const root=mkdtempSync(join(tmpdir(),'openspec compatibility '));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const bin=join(root,'tool bin'),project=join(root,'project');mkdirSync(bin);mkdirSync(join(project,'openspec/specs/access'),{recursive:true});
  writeFileSync(join(project,'openspec/specs/access/spec.md'),'# Access\n\n## Purpose\n\nDescribe access behavior in this isolated test project.\n\n## Requirements\n\n### Requirement: Access\nThe system SHALL allow access.\n\n#### Scenario: Allowed\n- **WHEN** requested\n- **THEN** access is allowed\n');
  const shim=`const args=process.argv.slice(2),cmd=args[0],root={path:process.cwd()};
if(cmd==='--version'){const fs=require('node:fs'),path=require('node:path').join(__dirname,'cli-version.txt');console.log(fs.existsSync(path)?fs.readFileSync(path,'utf8').trim():process.env.TEST_CLI_VERSION || '2.5.0');process.exit(0)}
const requirement={name:'Access',scenarios:[{name:'Allowed'}]};
let value=cmd==='context'?{root}:cmd==='list'?(args.includes('--specs')?{root,specs:[{id:'access',requirementCount:1}]}:{root,changes:[]}):cmd==='validate'?{root,items:[{id:'access',type:'spec',valid:!process.env.TEST_INVALID_SOURCE}]}:{root,id:'access',requirements:[requirement]};
const target=cmd==='list'?(args.includes('--specs')?'specs':args.includes('--archived')?'archive':'changes'):cmd;
if(process.env.TEST_CLI_BROKEN===target){
 if(process.env.TEST_CLI_FAILURE==='exit'){console.error('unknown command or option');process.exit(2)}
 if(process.env.TEST_CLI_FAILURE==='json'){console.log('not json');process.exit(0)}
 value={root:cmd==='context'?null:root,unsupportedContract:true};
}
console.log(JSON.stringify(value));
if(cmd==='validate' && process.env.TEST_INVALID_SOURCE)process.exit(1);
`;
  const script=join(bin,'fake.cjs');writeFileSync(script,shim);
  if(process.platform==='win32')writeFileSync(join(bin,'openspec.cmd'),'@"'+process.execPath+'" "'+script+'" %*\r\n');
  else writeFileSync(join(bin,'openspec'),'#!/usr/bin/env node\n'+shim,{mode:0o755});
  function git(...args){const result=spawnSync('git',args,{cwd:project,encoding:'utf8'});assert.equal(result.status,0,result.stderr);return result.stdout.trim()}
  git('init','-q');git('add','.');git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','Baseline');
  const run=(args,env={})=>spawnSync(process.execPath,[controller,...args],{cwd:project,encoding:'utf8',env:{...process.env,PATH:bin+delimiter+process.env.PATH,...env},timeout:30000});
  return {project,bin,git,run,dir:join(project,'.audit-openspec-runs/check')};
}
test('a compatible newer CLI starts, records its actual version and resumes',t=>{
  const f=fixture(t),start=f.run(['audit','--id','check']);assert.equal(start.status,0,start.stderr);
  const plan=JSON.parse(readFileSync(join(f.dir,'plan.json'),'utf8')).data;
  assert.equal(plan.version,'2.5.0');assert.equal(plan.cliContract,1);
  assert.match(readFileSync(join(f.dir,'summary.md'),'utf8'),/OpenSpec 2\.5\.0/);
  const resume=f.run(['resume','--id','check']);assert.equal(resume.status,0,resume.stderr);
  const changed=f.run(['resume','--id','check'],{TEST_CLI_VERSION:'2.6.0'});
  assert.equal(changed.status,1);assert.match(changed.stderr,/recorded 2\.5\.0, installed 2\.6\.0/);
  for(const action of ['status','rebuild']){
    const offline=f.run([action,'--id','check'],{TEST_CLI_VERSION:'not-a-version'});assert.equal(offline.status,0,offline.stderr);
  }
  assert.equal(f.git('status','--porcelain','--untracked-files=no'),'');
});
test('all required incompatible interfaces stop planning with an actionable error',t=>{
  const f=fixture(t);
  for(const target of ['context','specs','changes','archive','validate','show']){
    const id='bad-'+target;
    const result=f.run(['audit','--id',id],{TEST_CLI_VERSION:'3.0.0',TEST_CLI_BROKEN:target});
    assert.equal(result.status,1,result.stdout);assert.match(result.stderr,/OpenSpec 3\.0\.0 is incompatible/);
    assert.match(result.stderr,/required CLI contract.*Audit stopped/);
    assert.equal(existsSync(join(f.project,'.audit-openspec-runs',id,'plan.json')),false);
  }
  for(const failure of ['exit','json']){
    const result=f.run(['audit','--id','bad-'+failure],{TEST_CLI_BROKEN:'specs',TEST_CLI_FAILURE:failure});
    assert.equal(result.status,1);assert.match(result.stderr,/OpenSpec 2\.5\.0 is incompatible/);
  }
  assert.equal(f.git('status','--porcelain','--untracked-files=no'),'');
});
test('old versions are rejected and invalid Spec validation remains an audit warning',t=>{
  const f=fixture(t);
  let result=f.run(['audit','--id','old'],{TEST_CLI_VERSION:'2.2.9'});
  assert.equal(result.status,1);assert.match(result.stderr,/Minimum required version: 2\.3\.0/);
  result=f.run(['audit','--id','invalid-source'],{TEST_INVALID_SOURCE:'1'});
  assert.equal(result.status,0,result.stderr);
  const plan=JSON.parse(readFileSync(join(f.project,'.audit-openspec-runs/invalid-source/plan.json'),'utf8')).data;
  assert.ok(plan.warnings.some(w=>w.includes('Strict validation failed')));
});

test('a CLI version change inside an adapter stops before accepting its batch',t=>{
  const f=fixture(t),adapter=join(f.bin,'adapter.mjs');
  writeFileSync(adapter,`import {writeFileSync} from 'node:fs'; writeFileSync(${JSON.stringify(join(f.bin,'cli-version.txt'))},'2.6.0'); console.log('{}');`);
  const result=f.run(['run','--id','check','--adapter',adapter,'--limit','1']);
  assert.equal(result.status,1);assert.match(result.stderr,/recorded 2\.5\.0, installed 2\.6\.0/);
  assert.equal(existsSync(join(f.dir,'batches/B0001.json')),false);
  assert.equal(f.git('status','--porcelain','--untracked-files=no'),'');
});

test('a rejected old CLI creates no backup and the same unused ID can be retried',t=>{
  const f=fixture(t);
  const first=f.run(['audit','--id','check'],{TEST_CLI_VERSION:'2.2.9'});
  assert.equal(first.status,1);assert.match(first.stderr,/Minimum required version/);
  assert.equal(existsSync(join(f.dir,'tracked-baseline')),false);
  const retry=f.run(['audit','--id','check']);assert.equal(retry.status,0,retry.stderr);
  assert.equal(JSON.parse(retry.stdout).id,'check');
});
test('a failed initialization preserves backups and gives an actionable retry error',t=>{
  const f=fixture(t);
  const first=f.run(['audit','--id','check'],{TEST_CLI_BROKEN:'context'});
  assert.equal(first.status,1);assert.match(first.stderr,/incompatible/);
  assert.equal(existsSync(join(f.dir,'plan.json')),false);
  const backup=join(f.dir,'tracked-baseline/0'),before=readFileSync(backup);
  const retry=f.run(['audit','--id','check']);
  assert.equal(retry.status,1);assert.match(retry.stderr,/incomplete initialization.*new --id/);
  assert.doesNotMatch(retry.stderr,/EEXIST/);assert.deepEqual(readFileSync(backup),before);
  const fresh=f.run(['audit','--id','another']);assert.equal(fresh.status,0,fresh.stderr);
  assert.equal(f.git('status','--porcelain','--untracked-files=no'),'');
});
