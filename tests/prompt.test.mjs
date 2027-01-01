import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,cpSync,copyFileSync,readFileSync,writeFileSync,rmSync,existsSync,unlinkSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
function fixture(t) {
 const root=mkdtempSync(join(tmpdir(),'prompt installation '));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const source=join(root,'source archive'),project=join(root,'application');mkdirSync(join(source,'.github'),{recursive:true});mkdirSync(join(project,'openspec/specs'),{recursive:true});
 cpSync(resolve('.github/skills'),join(source,'.github/skills'),{recursive:true});cpSync(resolve('.github/prompts'),join(source,'.github/prompts'),{recursive:true});copyFileSync(resolve('Install-Skill.mjs'),join(source,'Install-Skill.mjs'));
 const version=readFileSync(join(source,'.github/skills/audit-openspec-drift/SKILL.md'),'utf8').match(/^  version: "([0-9.]+)"/m)[1];
 const run=(agent,...extra)=>spawnSync(process.execPath,[join(source,'Install-Skill.mjs'),'--project',project,'--release','v'+version,'--agent',agent,'--language','es',...extra],{encoding:'utf8'});
 return {source,project,run};
}
test('each agent receives a hidden core and an installed prompt that resolves its actual core',t=>{
 const f=fixture(t);
 const layouts=[['copilot','.github/skills/audit-openspec-drift','.github/prompts/audit-openspec-drift.prompt.md'],['codex','.agents/audit-openspec-drift','.agents/prompts/audit-openspec-drift.prompt.md'],['claude','.claude/skills/audit-openspec-drift','.claude/prompts/audit-openspec-drift.prompt.md']];
 for(const [agent,core,prompt] of layouts) {
  const r=f.run(agent);assert.equal(r.status,0,r.stderr);
  assert.match(readFileSync(join(f.project,core,'SKILL.md'),'utf8'),/^user-invocable: false\s*$/m);
  const text=readFileSync(join(f.project,prompt),'utf8');assert.ok(text.includes(core+'/SKILL.md'));
  assert.ok(existsSync(join(f.project,core,'scripts/scope.mjs')));
  assert.ok(existsSync(join(f.project,core,'scripts/mutations.mjs')));
  assert.equal(JSON.parse(readFileSync(join(f.project,core,'settings.json'),'utf8')).outputLanguage,'es');
 }
 assert.equal(existsSync(join(f.project,'.agents/skills/audit-openspec-drift/SKILL.md')),false);
 assert.equal(existsSync(join(f.project,'.codex/config.toml')),false);
 const wrapper=readFileSync(join(f.project,'.claude/commands/audit-openspec-drift-prompt.md'),'utf8');
 assert.ok(wrapper.includes('$ARGUMENTS'));assert.ok(wrapper.includes('.claude/prompts/audit-openspec-drift.prompt.md'));assert.match(wrapper,/^disable-model-invocation: true$/m);
 assert.equal(existsSync(join(f.project,'.claude/commands/audit-openspec-drift.md')),false);
});
test('Codex update previews and migrates a legacy discovered core while preserving custom files',t=>{
 const f=fixture(t),legacy=join(f.project,'.agents/skills/audit-openspec-drift'),current=join(f.project,'.agents/audit-openspec-drift');
 mkdirSync(join(f.project,'.agents/skills'),{recursive:true});cpSync(join(f.source,'.github/skills/audit-openspec-drift'),legacy,{recursive:true});writeFileSync(join(legacy,'team-notes.md'),'Keep these custom notes.');
 let r=f.run('codex','--update','--dry-run');assert.equal(r.status,0,r.stderr);assert.ok(r.stdout.includes('Would migrate'));assert.equal(existsSync(current),false);assert.equal(existsSync(join(legacy,'SKILL.md')),true);
 r=f.run('codex','--update');assert.equal(r.status,0,r.stderr);assert.equal(existsSync(legacy),false);assert.equal(readFileSync(join(current,'team-notes.md'),'utf8'),'Keep these custom notes.');
 assert.ok(readFileSync(join(f.project,'.agents/prompts/audit-openspec-drift.prompt.md'),'utf8').includes('.agents/audit-openspec-drift/SKILL.md'));
});
test('a missing source prompt blocks update before any installed files are replaced',t=>{
 const f=fixture(t);assert.equal(f.run('copilot').status,0);
 const target=join(f.project,'.github/skills/audit-openspec-drift/SKILL.md'),before=readFileSync(target);
 writeFileSync(join(f.source,'.github/skills/audit-openspec-drift/SKILL.md'),readFileSync(target,'utf8')+'\nShould not be copied.\n');
 unlinkSync(join(f.source,'.github/prompts/audit-openspec-drift.prompt.md'));
 const r=f.run('copilot','--update');assert.notEqual(r.status,0);assert.ok(r.stderr.includes('Missing or invalid source file'));assert.deepEqual(readFileSync(target),before);
});
test('conflicting legacy and current Codex installations stop without merging them',t=>{
 const f=fixture(t);assert.equal(f.run('codex').status,0);
 const legacy=join(f.project,'.agents/skills/audit-openspec-drift');mkdirSync(legacy,{recursive:true});writeFileSync(join(legacy,'SKILL.md'),'Keep legacy copy.');
 const current=join(f.project,'.agents/audit-openspec-drift/SKILL.md'),before=readFileSync(current);
 const r=f.run('codex','--update');assert.notEqual(r.status,0);assert.ok(r.stderr.includes('Both legacy and current'));assert.equal(readFileSync(join(legacy,'SKILL.md'),'utf8'),'Keep legacy copy.');assert.deepEqual(readFileSync(current),before);
});
