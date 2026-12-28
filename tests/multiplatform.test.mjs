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

test('installer rejects missing values before reading or writing a project', () => {
  for (const option of ['--project','--release','--agent']) {
    for (const tail of [[],['--dry-run'],[''],['  ']]) {
      const result=spawnSync(process.execPath,[resolve('Install-Skill.mjs'),option,...tail],{encoding:'utf8'});
      assert.equal(result.status,1);
      assert.ok(result.stderr.includes('Missing value for '+option),result.stderr);
      assert.equal(result.stdout,'');
    }
  }
  // PowerShell can omit an unset variable from native argv: reproduce that exact shape.
  const result=spawnSync(process.execPath,[resolve('Install-Skill.mjs'),
    '--project','--release','v1.3.0','--agent','copilot','--update','--dry-run'],{encoding:'utf8'});
  assert.equal(result.status,1);
  assert.ok(result.stderr.includes('Missing value for --project'),result.stderr);
  assert.ok(!result.stderr.includes('Invalid argument: v1.3.0'));
});

test('guide installation runs in fresh PowerShell sessions for all three agents', t => {
  const root=mkdtempSync(join(tmpdir(),'guide installation '));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const source=join(root,'source archive with spaces');
  mkdirSync(join(source,'.github','skills'),{recursive:true});
  cpSync(resolve('.github/skills/audit-openspec-drift'),join(source,'.github/skills/audit-openspec-drift'),{recursive:true});
  copyFileSync(resolve('Install-Skill.mjs'),join(source,'Install-Skill.mjs'));
  const version=readFileSync(join(source,'.github/skills/audit-openspec-drift/SKILL.md'),'utf8').match(/^  version: "([0-9.]+)"/m)[1];
  const guide=readFileSync('audit-openspec-drift-guide-en.md','utf8');
  const section=guide.slice(guide.indexOf('## 3. '),guide.indexOf('## 4. '));
  const block=section.match(/```powershell\r?\n([\s\S]*?)\r?\n```/)[1];
  // Override only the documented user settings, not the commands being tested.
  const command=block
    .replace(/^    \$Source = .+$/m,'    $Source = $env:AUDIT_INSTALL_SOURCE')
    .replace(/^    \$Agent = .+$/m,'    $Agent = $env:AUDIT_INSTALL_AGENT')
    .replace(/^    \$Apply = .+$/m,"    $Apply = $env:AUDIT_INSTALL_APPLY -eq 'true'");
  for (const [agent,folder] of [['copilot','.github'],['codex','.agents'],['claude','.claude']]) {
    const project=join(root,agent+' application with spaces');
    mkdirSync(join(project,'openspec/specs'),{recursive:true});
    for (const apply of [false,true]) {
      const result=spawnSync('pwsh',['-NoProfile','-NonInteractive','-Command',command],{
        cwd:project, encoding:'utf8', timeout:30000,
        env:{...process.env,AUDIT_INSTALL_SOURCE:source,AUDIT_INSTALL_AGENT:agent,AUDIT_INSTALL_APPLY:String(apply)}
      });
      assert.equal(result.status,0,result.error?.message || result.stderr);
      assert.equal(result.stderr,'');
      assert.ok(result.stdout.includes(`${apply?'Installed':'Preview'} v${version} for ${agent}`),result.stdout);
      assert.equal(existsSync(join(project,folder)),apply);
      if (apply) {
        assert.ok(result.stdout.includes('audit-openspec-drift v'+version),result.stdout);
        const controller=join(project,folder,'skills/audit-openspec-drift/scripts/audit.mjs');
        assert.equal(readFileSync(controller,'utf8'),readFileSync(join(source,'.github/skills/audit-openspec-drift/scripts/audit.mjs'),'utf8'));
      }
    }
  }
  const wrongProject=join(root,'not an OpenSpec project');
  mkdirSync(wrongProject);
  const result=spawnSync('pwsh',['-NoProfile','-NonInteractive','-Command',command],{
    cwd:wrongProject,encoding:'utf8',timeout:30000,
    env:{...process.env,AUDIT_INSTALL_SOURCE:source,AUDIT_INSTALL_AGENT:'copilot',AUDIT_INSTALL_APPLY:'true'}
  });
  assert.notEqual(result.status,0);
  assert.ok(result.stderr.includes('Project must be the application root'),result.stderr);
  assert.ok(!existsSync(join(wrongProject,'.github')));
});
