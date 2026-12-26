import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, cpSync, copyFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

test('installer selects each agent path, checks release and protects existing installs', t => {
  const root=mkdtempSync(join(tmpdir(),'multiplatform skill '));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const source=join(root,'source archive'), project=join(root,'project with spaces');
  mkdirSync(join(source,'.github','skills'),{recursive:true});
  mkdirSync(join(project,'openspec'),{recursive:true});
  cpSync(resolve('.github/skills/audit-openspec-drift'),join(source,'.github/skills/audit-openspec-drift'),{recursive:true});
  copyFileSync(resolve('Install-Skill.mjs'),join(source,'Install-Skill.mjs'));
  const version=readFileSync(join(source,'.github/skills/audit-openspec-drift/SKILL.md'),'utf8').match(/^  version: "([0-9.]+)"/m)[1];
  const run=(agent,release='v'+version,...extra)=>spawnSync(process.execPath,[join(source,'Install-Skill.mjs'),'--project',project,'--release',release,'--agent',agent,...extra],{encoding:'utf8'});
  assert.notEqual(run('copilot','v9.9.9').status,0);
  assert.equal(existsSync(join(project,'.github')),false);
  for(const [agent,folder] of [['copilot','.github'],['codex','.agents'],['claude','.claude']]) {
    assert.equal(run(agent,'v'+version,'--dry-run').status,0);
    assert.equal(existsSync(join(project,folder)),false);
    const result=run(agent); assert.equal(result.status,0,result.stderr);
    assert.ok(existsSync(join(project,folder,'skills/audit-openspec-drift/SKILL.md')));
    assert.ok(existsSync(join(project,folder,'skills/audit-openspec-drift/scripts/read_trx.py')));
    assert.ok(existsSync(join(project,folder,'skills/audit-openspec-drift/scripts/baseline.mjs')));
    assert.notEqual(run(agent).status,0);
    assert.equal(run(agent,'v'+version,'--update').status,0);
  }
});
