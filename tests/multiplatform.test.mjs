import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, cpSync, copyFileSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';

function gitAt(root,...args) {
  const result=spawnSync('git',['-C',root,...args],{encoding:'utf8'});
  assert.equal(result.status,0,result.error?.message || result.stderr);
  return result.stdout.trim();
}

test('installer selects each agent path, checks release and protects existing installs', t => {
  const root=mkdtempSync(join(tmpdir(),'multiplatform skill '));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const source=join(root,'source archive'), project=join(root,'project with spaces');
  mkdirSync(join(source,'.github','skills'),{recursive:true});
  mkdirSync(join(project,'openspec'),{recursive:true});
  cpSync(resolve('.github/skills/audit-openspec-drift'),join(source,'.github/skills/audit-openspec-drift'),{recursive:true});
  copyFileSync(resolve('Install-Skill.mjs'),join(source,'Install-Skill.mjs'));
  mkdirSync(join(source,'.github/prompts'),{recursive:true});
  copyFileSync(resolve('.github/prompts/audit-openspec-drift.prompt.md'),join(source,'.github/prompts/audit-openspec-drift.prompt.md'));
  const version=readFileSync(join(source,'.github/skills/audit-openspec-drift/SKILL.md'),'utf8').match(/^  version: "([0-9.]+)"/m)[1];
  const run=(agent,release='v'+version,...extra)=>spawnSync(process.execPath,[join(source,'Install-Skill.mjs'),'--project',project,'--release',release,'--agent',agent,'--language','en',...extra],{encoding:'utf8'});
  assert.notEqual(run('copilot','v9.9.9').status,0);
  assert.equal(existsSync(join(project,'.github')),false);
  for(const [agent,folder] of [['copilot','.github'],['codex','.agents'],['claude','.claude']]) {
    assert.equal(run(agent,'v'+version,'--dry-run').status,0);
    assert.equal(existsSync(join(project,folder)),false);
    const result=run(agent); assert.equal(result.status,0,result.stderr);
    assert.ok(existsSync(join(project,folder,agent==='codex'?'audit-openspec-drift/SKILL.md':'skills/audit-openspec-drift/SKILL.md')));
    assert.ok(existsSync(join(project,folder,agent==='codex'?'audit-openspec-drift/scripts/read_trx.py':'skills/audit-openspec-drift/scripts/read_trx.py')));
    assert.ok(existsSync(join(project,folder,agent==='codex'?'audit-openspec-drift/scripts/baseline.mjs':'skills/audit-openspec-drift/scripts/baseline.mjs')));
    assert.notEqual(run(agent).status,0);
    assert.equal(run(agent,'v'+version,'--update').status,0);
  }
});

test('installer rejects missing values before reading or writing a project', () => {
  for (const option of ['--project','--release','--agent','--language']) {
    for (const tail of [[],['--dry-run'],[''],['  ']]) {
      const result=spawnSync(process.execPath,[resolve('Install-Skill.mjs'),option,...tail],{encoding:'utf8'});
      assert.equal(result.status,1);
      assert.ok(result.stderr.includes('Missing value for '+option),result.stderr);
      assert.equal(result.stdout,'');
    }
  }
  // PowerShell can omit an unset variable from native argv: reproduce that exact shape.
  const result=spawnSync(process.execPath,[resolve('Install-Skill.mjs'),
    '--project','--release','v1.3.0','--agent','copilot','--language','en','--update','--dry-run'],{encoding:'utf8'});
  assert.equal(result.status,1);
  assert.ok(result.stderr.includes('Missing value for --project'),result.stderr);
  assert.ok(!result.stderr.includes('Invalid argument: v1.3.0'));
});

test('guide installation runs in fresh PowerShell sessions for all three agents', t => {
  const root=mkdtempSync(join(tmpdir(),'guide installation '));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const source=join(root,'source checkout with spaces');
  mkdirSync(join(source,'.github','skills'),{recursive:true});
  cpSync(resolve('.github/skills/audit-openspec-drift'),join(source,'.github/skills/audit-openspec-drift'),{recursive:true});
  copyFileSync(resolve('Install-Skill.mjs'),join(source,'Install-Skill.mjs'));
  mkdirSync(join(source,'.github/prompts'),{recursive:true});
  copyFileSync(resolve('.github/prompts/audit-openspec-drift.prompt.md'),join(source,'.github/prompts/audit-openspec-drift.prompt.md'));
  const version=readFileSync(join(source,'.github/skills/audit-openspec-drift/SKILL.md'),'utf8').match(/^  version: "([0-9.]+)"/m)[1];
  gitAt(source,'init','-q');
  gitAt(source,'add','.');
  gitAt(source,'-c','user.name=Installer Test','-c','user.email=installer-test@example.invalid','commit','-qm','Release files');
  gitAt(source,'-c','user.name=Installer Test','-c','user.email=installer-test@example.invalid','tag','-a','v'+version,'-m','Release fixture');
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
        const controller=join(project,folder,agent==='codex'?'audit-openspec-drift/scripts/audit.mjs':'skills/audit-openspec-drift/scripts/audit.mjs');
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

test('Git checkout failures retain the failing command and diagnostic without changing the destination', t => {
  const root=mkdtempSync(join(tmpdir(),'git installer diagnostics '));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const source=join(root,'source checkout'),project=join(root,'application');
  mkdirSync(join(source,'.github/skills'),{recursive:true});
  mkdirSync(join(project,'openspec/specs'),{recursive:true});
  cpSync(resolve('.github/skills/audit-openspec-drift'),join(source,'.github/skills/audit-openspec-drift'),{recursive:true});
  copyFileSync(resolve('Install-Skill.mjs'),join(source,'Install-Skill.mjs'));
  mkdirSync(join(source,'.github/prompts'),{recursive:true});
  copyFileSync(resolve('.github/prompts/audit-openspec-drift.prompt.md'),join(source,'.github/prompts/audit-openspec-drift.prompt.md'));
  const version=readFileSync(join(source,'.github/skills/audit-openspec-drift/SKILL.md'),'utf8').match(/^  version: "([0-9.]+)"/m)[1];
  const run=(env=process.env)=>spawnSync(process.execPath,[join(source,'Install-Skill.mjs'),
    '--project',project,'--release','v'+version,'--agent','copilot','--language','en','--update'],{env,encoding:'utf8'});
  const failure=(result,step,detail)=>{
    assert.equal(result.status,1);
    assert.ok(result.stderr.includes('Cannot verify release checkout ('+step+')'),result.stderr);
    assert.ok(result.stderr.includes('Command: git "-C"'),result.stderr);
    assert.ok(result.stderr.includes(detail),result.stderr);
    assert.ok(result.stderr.includes('The target project has not been changed.'),result.stderr);
    assert.equal(existsSync(join(project,'.github')),false);
  };
  gitAt(source,'init','-q');
  let expected=spawnSync('git',['-C',source,'rev-parse','--verify','HEAD'],{encoding:'utf8'});
  failure(run(),'source HEAD',expected.stderr.trim());
  gitAt(source,'add','.');
  gitAt(source,'-c','user.name=Installer Test','-c','user.email=installer-test@example.invalid','commit','-qm','Release files');
  expected=spawnSync('git',['-C',source,'rev-parse','--verify','refs/tags/v'+version+'^{commit}'],{encoding:'utf8'});
  failure(run(),'release tag v'+version,expected.stderr.trim());
  gitAt(source,'tag','v'+version);
  const withoutGit=Object.fromEntries(Object.entries(process.env).filter(([name])=>name.toLowerCase()!=='path'));
  withoutGit.PATH='';
  failure(run(withoutGit),'source HEAD','Git process error: ENOENT');
  writeFileSync(join(source,'.git/index'),'invalid index');
  expected=spawnSync('git',['-C',source,'status','--porcelain'],{encoding:'utf8'});
  failure(run(),'managed source files',expected.stderr.trim());
});

test('guide downloads and extracts a tagged ZIP and installs it without invoking Git', async t => {
  const root=mkdtempSync(join(tmpdir(),'ZIP guide with spaces '));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const snapshot=join(root,'release snapshot');
  mkdirSync(join(snapshot,'.github/skills'),{recursive:true});
  cpSync(resolve('.github/skills/audit-openspec-drift'),join(snapshot,'.github/skills/audit-openspec-drift'),{recursive:true});
  copyFileSync(resolve('Install-Skill.mjs'),join(snapshot,'Install-Skill.mjs'));
  mkdirSync(join(snapshot,'.github/prompts'),{recursive:true});
  copyFileSync(resolve('.github/prompts/audit-openspec-drift.prompt.md'),join(snapshot,'.github/prompts/audit-openspec-drift.prompt.md'));
  const version=readFileSync(join(snapshot,'.github/skills/audit-openspec-drift/SKILL.md'),'utf8').match(/^  version: "([0-9.]+)"/m)[1];
  gitAt(snapshot,'init','-q');
  gitAt(snapshot,'add','.');
  gitAt(snapshot,'-c','user.name=Installer Test','-c','user.email=installer-test@example.invalid','commit','-qm','Release files');
  gitAt(snapshot,'tag','v'+version);
  const archive=join(root,'tag.zip');
  gitAt(snapshot,'archive','--format=zip','--prefix=audit-openspec-drift-'+version+'/', '--output='+archive,'v'+version);
  const bytes=readFileSync(archive);
  const server=createServer((request,response)=>{
    response.writeHead(200,{'Content-Type':'application/zip','Content-Length':bytes.length});
    response.end(bytes);
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  t.after(() => new Promise(resolve=>server.close(resolve)));
  const download=join(root,'download with spaces');
  const guide=readFileSync('audit-openspec-drift-guide-en.md','utf8');
  const section=guide.slice(guide.indexOf('## 2. '),guide.indexOf('## 3. '));
  const command=section.match(/```powershell\r?\n([\s\S]*?)\r?\n```/)[1]
    .replace(/^    \$DownloadRoot = .+$/m,'    $DownloadRoot = $env:AUDIT_DOWNLOAD_ROOT')
    .replace(/^    \$Url = .+$/m,'    $Url = $env:AUDIT_RELEASE_URL');
  const result=await new Promise((resolve,reject)=>{
    const child=spawn('pwsh',['-NoProfile','-NonInteractive','-Command',command],{
      cwd:root,timeout:60000,env:{...process.env,AUDIT_DOWNLOAD_ROOT:download,
        AUDIT_RELEASE_URL:`http://127.0.0.1:${server.address().port}/v${version}.zip`}
    });
    let stdout='',stderr='';
    child.stdout.on('data',data=>stdout+=data);
    child.stderr.on('data',data=>stderr+=data);
    child.on('error',reject);
    child.on('close',status=>resolve({status,stdout,stderr}));
  });
  assert.equal(result.status,0,result.stderr);
  const source=join(download,'audit-openspec-drift-'+version);
  assert.ok(result.stdout.includes('Source folder: '+source));
  assert.equal(existsSync(join(source,'.git')),false);
  const env=Object.fromEntries(Object.entries(process.env).filter(([name])=>name.toLowerCase()!=='path'));
  env.PATH='';
  const project=join(root,'application');
  mkdirSync(join(project,'openspec/specs'),{recursive:true});
  const installed=spawnSync(process.execPath,[join(source,'Install-Skill.mjs'),
    '--project',project,'--release','v'+version,'--agent','copilot','--language','en','--update'],{encoding:'utf8',env});
  assert.equal(installed.status,0,installed.stderr);
  const destination=join(project,'.github/skills/audit-openspec-drift');
  // Git archive may apply platform line endings. Installation must preserve the extracted bytes.
  assert.deepEqual(readFileSync(join(destination,'SKILL.md')),readFileSync(join(source,'.github/skills/audit-openspec-drift/SKILL.md')));
  assert.ok(existsSync(join(destination,'scripts/read_trx.py')));
});
