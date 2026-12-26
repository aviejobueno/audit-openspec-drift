import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const controller=resolve('.github/skills/audit-openspec-drift/scripts/audit.mjs');
const spec='# Access\n\n## Purpose\n\nDescribe access behavior for this isolated audit test.\n\n## Requirements\n\n### Requirement: Access\nThe system SHALL allow access.\n\n#### Scenario: Access\n- **WHEN** a request arrives\n- **THEN** access is allowed\n';
function fixture(t) {
  const root=mkdtempSync(join(tmpdir(),'tracked audit '));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  mkdirSync(join(root,'openspec/specs/access'),{recursive:true});
  mkdirSync(join(root,'src'),{recursive:true});
  mkdirSync(join(root,'node_modules/vitest'),{recursive:true});
  writeFileSync(join(root,'openspec/specs/access/spec.md'),spec);
  writeFileSync(join(root,'src/app.js'),'export const access = true;\r\n');
  writeFileSync(join(root,'sample.test.js'),"test('access', () => {\n  expect(value).toBe(true);\n});\n");
  writeFileSync(join(root,'package.json'),'{}\n');
  writeFileSync(join(root,'.gitignore'),'node_modules/\n');
  const git=(...args)=>{const r=spawnSync('git',args,{cwd:root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim()};
  git('init','-q');git('add','.');git('-c','user.name=Audit Test','-c','user.email=audit-test@example.invalid','commit','-qm','Baseline');
  const run=(...args)=>spawnSync(process.execPath,[controller,...args],{cwd:root,encoding:'utf8',timeout:90000});
  const start=()=>{const r=run('audit','--id','example');assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout)};
  return {root,git,run,start,dir:join(root,'.audit-openspec-runs/example')};
}

test('requires a clean attached branch but ignores untracked files',t=>{
  const f=fixture(t); writeFileSync(join(f.root,'untracked.txt'),'keep');
  writeFileSync(join(f.root,'src/app.js'),'dirty');
  let r=f.run('audit','--id','dirty'); assert.equal(r.status,1); assert.match(r.stderr,/clean branch/);
  f.git('restore','src/app.js');
  const task=f.start(); assert.equal(task.action,'review');
  const status=f.run('status','--id','example'); assert.equal(status.status,0,status.stderr);
  assert.equal(JSON.parse(status.stdout).branch,f.git('symbolic-ref','--short','HEAD'));
  assert.equal(JSON.parse(status.stdout).commit,f.git('rev-parse','HEAD'));
  assert.equal(JSON.parse(status.stdout).baselineCheckPending,true);
  assert.equal(readFileSync(join(f.root,'untracked.txt'),'utf8'),'keep');
});

test('untracked specifications are excluded and reported as a coverage limitation',t=>{
  const f=fixture(t);
  mkdirSync(join(f.root,'openspec/specs/untracked'),{recursive:true});
  writeFileSync(join(f.root,'openspec/specs/untracked/spec.md'),spec);
  f.start();
  const plan=JSON.parse(readFileSync(join(f.dir,'plan.json'),'utf8')).data;
  assert.ok(plan.warnings.some(w=>w.includes('Untracked specification excluded')));
  assert.ok(plan.batches.every(b=>!b.path?.includes('/untracked/')));
});

test('a detached HEAD, staged new file and hidden tracked flags refuse to start',t=>{
  const f=fixture(t); const branch=f.git('symbolic-ref','--short','HEAD');
  f.git('switch','--detach');
  let r=f.run('audit','--id','detached'); assert.equal(r.status,1);
  f.git('switch',branch);
  writeFileSync(join(f.root,'new-staged.txt'),'staged'); f.git('add','new-staged.txt');
  r=f.run('audit','--id','staged'); assert.equal(r.status,1); assert.match(r.stderr,/clean branch/);
  f.git('restore','--staged','new-staged.txt');
  f.git('update-index','--assume-unchanged','src/app.js');
  r=f.run('audit','--id','hidden'); assert.equal(r.status,1); assert.match(r.stderr,/assume-unchanged/);
});

test('branch and commit changes stop recovery without touching the new revision',t=>{
  const f=fixture(t); f.start(); f.git('switch','-c','other');
  writeFileSync(join(f.root,'src/app.js'),'new branch work');
  let r=f.run('resume','--id','example'); assert.equal(r.status,1); assert.match(r.stderr,/branch or commit changed/);
  assert.equal(readFileSync(join(f.root,'src/app.js'),'utf8'),'new branch work');
  f.git('restore','src/app.js'); f.git('switch','-');
  f.git('-c','user.name=Audit Test','-c','user.email=audit-test@example.invalid','commit','--allow-empty','-qm','New commit');
  r=f.run('resume','--id','example'); assert.equal(r.status,1); assert.match(r.stderr,/branch or commit changed/);
});

test('an advanced remote-tracking ref does not change the local audit baseline',t=>{
  const f=fixture(t); f.start();
  const head=f.git('rev-parse','HEAD'), tree=f.git('rev-parse','HEAD^{tree}');
  const other=f.git('-c','user.name=Audit Test','-c','user.email=audit-test@example.invalid','commit-tree',tree,'-p',head,'-m','Remote advance');
  f.git('update-ref','refs/remotes/origin/main',other);
  const r=f.run('resume','--id','example'); assert.equal(r.status,0,r.stderr);
  assert.equal(f.git('rev-parse','HEAD'),head);
});

test('observe restores changed and deleted tracked files even when the runner fails',t=>{
  const f=fixture(t); f.start();
  const runner=join(f.root,'node_modules/vitest/vitest.mjs');
  writeFileSync(runner,`import {writeFileSync,unlinkSync} from 'node:fs';\nwriteFileSync('src/app.js','changed');\nunlinkSync('openspec/specs/access/spec.md');\nwriteFileSync('untracked-created.txt','keep');\nprocess.exit(2);\n`);
  const r=f.run('observe','--id','example','--runner','vitest','--project','package.json','--target','sample.test.js');
  assert.equal(r.status,1); assert.match(r.stderr,/changed during execution and were restored/);
  assert.equal(readFileSync(join(f.root,'src/app.js'),'utf8'),'export const access = true;\r\n');
  assert.equal(readFileSync(join(f.root,'openspec/specs/access/spec.md'),'utf8'),spec);
  assert.equal(readFileSync(join(f.root,'untracked-created.txt'),'utf8'),'keep');
  assert.equal(f.git('status','--porcelain','--untracked-files=no'),'');
  assert.equal(existsSync(join(f.dir,'tracked-recovery.json')),false);
  const recovery=join(f.dir,'recovery',readdirSync(join(f.dir,'recovery'))[0]);
  const manifest=JSON.parse(readFileSync(join(recovery,'manifest.json'),'utf8'));
  const changed=manifest.find(item=>item.path==='src/app.js');
  assert.equal(readFileSync(join(recovery,changed.backup),'utf8'),'changed');
  assert.equal(manifest.find(item=>item.path==='openspec/specs/access/spec.md').backup,null);
});

test('a successful test that changes tracked source is restored and its receipt is rejected',t=>{
  const f=fixture(t); f.start();
  const runner=join(f.root,'node_modules/vitest/vitest.mjs');
  writeFileSync(runner,`import {writeFileSync} from 'node:fs'; import {resolve} from 'node:path';\nwriteFileSync('src/app.js','changed');\nconst output=process.argv.find(x=>x.startsWith('--outputFile=')).slice('--outputFile='.length);\nwriteFileSync(output,JSON.stringify({testResults:[{name:resolve('sample.test.js'),assertionResults:[{fullName:'access',title:'access',status:'passed',failureMessages:[]}]}]}));\n`);
  const r=f.run('observe','--id','example','--runner','vitest','--project','package.json','--target','sample.test.js');
  assert.equal(r.status,1); assert.match(r.stderr,/result is inconclusive/);
  assert.equal(readFileSync(join(f.root,'src/app.js'),'utf8'),'export const access = true;\r\n');
  const status=f.run('status','--id','example'); assert.equal(status.status,0,status.stderr);
  assert.equal(JSON.parse(status.stdout).testExecutions,0);
});

test('resuming a dirty active batch restores its tracked files and requires a fresh review',t=>{
  const f=fixture(t); f.start();
  writeFileSync(join(f.root,'src/app.js'),'changed during review');
  let r=f.run('resume','--id','example'); assert.equal(r.status,1); assert.match(r.stderr,/were restored/);
  assert.equal(readFileSync(join(f.root,'src/app.js'),'utf8'),'export const access = true;\r\n');
  r=f.run('resume','--id','example'); assert.equal(r.status,0,r.stderr); assert.equal(JSON.parse(r.stdout).action,'review');
});

test('a modified Git index stops recovery without resetting staged work',t=>{
  const f=fixture(t); f.start();
  writeFileSync(join(f.root,'src/app.js'),'staged change'); f.git('add','src/app.js');
  const r=f.run('resume','--id','example'); assert.equal(r.status,1); assert.match(r.stderr,/Git index changed/);
  assert.equal(readFileSync(join(f.root,'src/app.js'),'utf8'),'staged change');
  assert.match(f.git('status','--porcelain','--untracked-files=no'),/^M\s+src\/app.js/);
});

test('an interrupted observation restores tracked files before a batch can resume',t=>{
  const f=fixture(t); const task=f.start();
  const data={runToken:task.runToken,phase:'observe'};
  const json=x=>JSON.stringify(x,null,2)+'\n';
  const checksum=createHash('sha256').update(json(data)).digest('hex');
  writeFileSync(join(f.dir,'tracked-recovery.json'),json({checksum,data}));
  writeFileSync(join(f.root,'src/app.js'),'interrupted change');
  let r=f.run('resume','--id','example'); assert.equal(r.status,1); assert.match(r.stderr,/were restored/);
  assert.equal(readFileSync(join(f.root,'src/app.js'),'utf8'),'export const access = true;\r\n');
  r=f.run('resume','--id','example'); assert.equal(r.status,0,r.stderr); assert.equal(JSON.parse(r.stdout).action,'review');
});

test('corrupt backups stop restoration without overwriting the changed file',t=>{
  const f=fixture(t); const task=f.start();
  const plan=JSON.parse(readFileSync(join(f.dir,'plan.json'),'utf8')).data;
  const item=plan.gitProtection.files.find(x=>x.path==='src/app.js');
  const data={runToken:task.runToken,phase:'observe'}, json=x=>JSON.stringify(x,null,2)+'\n';
  const checksum=createHash('sha256').update(json(data)).digest('hex');
  writeFileSync(join(f.dir,'tracked-recovery.json'),json({checksum,data}));
  writeFileSync(join(f.dir,'tracked-baseline',item.backup),'corrupted');
  writeFileSync(join(f.root,'src/app.js'),'do not overwrite');
  const r=f.run('resume','--id','example'); assert.equal(r.status,1); assert.match(r.stderr,/backup is damaged/);
  assert.equal(readFileSync(join(f.root,'src/app.js'),'utf8'),'do not overwrite');
});
