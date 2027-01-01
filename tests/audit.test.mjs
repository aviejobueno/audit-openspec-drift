// Run from the repository root with Node.js and OpenSpec 2.3.0 on PATH.
// Exercise the shipped specification in temporary workspaces, never a user's files.
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { behaviorState, checkBehavior, normalizeCases, readVitest, recordExecution, reconcileExecutions }
  from '../.github/skills/audit-openspec-drift/scripts/behavior.mjs';

import { consolidate, renderBatch } from '../.github/skills/audit-openspec-drift/scripts/reports.mjs';

import { skillVersion } from '../.github/skills/audit-openspec-drift/scripts/plan.mjs';

const selectedRelease = 'v' + skillVersion;
const scripts = resolve('.github/skills/audit-openspec-drift/scripts');
const spec = readFileSync('openspec/specs/audit-openspec-drift/spec.md', 'utf8');
const count = prefix => spec.split('\n').filter(line => line.startsWith(prefix)).length;
const requirements = count('### Requirement:');
const scenarios = count('#### Scenario:');

function project(t) {
  const root = mkdtempSync(join(tmpdir(), 'audit openspec-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  mkdirSync(join(root, 'openspec/changes/archive'), {recursive:true});
  const run = join(root, '.audit-openspec-runs/historical');
  function add(name, text) {
    const path = join(root, 'openspec/specs', name);
    mkdirSync(dirname(path), {recursive:true});
    writeFileSync(path, text);
  }
  function command(action, input, failure, ...args) {
    if (action === 'audit' && !existsSync(join(root,'.git'))) {
      for (const args of [['init','-q'],['add','.'],['-c','user.name=Audit Test','-c','user.email=audit-test@example.invalid','commit','-qm','Baseline']]) {
        const git=spawnSync('git',args,{cwd:root,encoding:'utf8'});
        assert.equal(git.status,0,git.stderr);
      }
    }
    const proc = spawnSync(process.execPath, [join(scripts, 'audit.mjs'), action, ...args], {
      cwd:root, input:JSON.stringify(input), encoding:'utf8', timeout:90000
    });
    if (failure) {
      assert.equal(proc.status, 1, proc.stderr);
      assert.match(proc.stderr, failure);
      return;
    }
    assert.equal(proc.status, 0, proc.error?.message || proc.stderr);
    return JSON.parse(proc.stdout);
  }
  const plan = () => JSON.parse(readFileSync(join(run, 'plan.json'), 'utf8')).data;
  return {root, run, add, command, plan};
}

test('nested and supplementary Markdown, hidden rules, empty scenarios, fences and duplicate titles', t => {
  const {add, command, plan} = project(t);
  const title = spec.match(/^#### Scenario:.+$/m)[0];
  const changed = spec.replace('### Requirement: Evidence', '## Additional rules\n\n### Requirement: Evidence');
  add('audit/history/spec.md', '\uFEFF' + (changed + '\n' + title + '\n').replaceAll('\n', '\r\n'));
  add('audit/spec.md', spec + '\n~~~markdown\n' + spec + '\n~~~\n<!--\n' + spec + '\n-->\n');
  add('supplementary.MD', spec);
  add('notes.md', '');
  add('draft/spec.md', '**Scenario: Supplementary title**\n');
  const task = command('audit', undefined, null, '--batch-size', '3');
  const p = plan();
  const entries = p.batches.flatMap(batch => batch.entries);
  assert.equal(p.documents, 5);
  assert.ok(p.warnings.some(warning => warning.includes('outside a Markdown heading')));
  assert.equal(p.requirements, 3 * requirements);
  assert.equal(p.scenarios, 3 * scenarios + 1);
  assert.equal(new Set(entries.map(entry => entry.id)).size, entries.length);
  assert.ok(p.batches.every(batch => batch.entries.length <= 3));
  assert.equal(p.batches.at(-1).id, 'final-review');
  assert.ok(entries.some(entry => entry.manual && entry.type === 'requirement'));
  assert.ok(entries.some(entry => entry.type === 'scenario' && entry.empty));
  assert.ok(entries.some(entry => entry.type === 'document'));
  assert.ok(task.entries.some(entry => entry.requirementText?.includes('SHALL')));
  assert.ok(p.warnings.length);
  assert.ok(command('status').partialCoverage);
});

test('inventory remains reviewable with no canonical spec.md files', t => {
  const {add, command, plan} = project(t);
  add('retained.markdown', spec);
  const task = command('audit');
  assert.equal(task.path, 'openspec/specs/retained.markdown');
  assert.equal(plan().scenarios, scenarios);
  assert.equal(plan().requirements, requirements);
});

test('references, rejected results, interruption, recovery, baseline and scope', t => {
  const {root, run, add, command} = project(t);
  add('audit/spec.md', spec);
  copyFileSync(join(scripts, 'reports.mjs'), join(root, 'reports.mjs'));
  copyFileSync(import.meta.filename, join(root, 'audit.test.mjs'));
  function ref(path, symbol) {
    const line = readFileSync(join(root, path), 'utf8').split('\n').findIndex(s => s.includes(symbol)) + 1;
    return {path, line, symbol};
  }
  const code = ref('reports.mjs', 'validateRefs');
  const check = ref('audit.test.mjs', 'assert.match');
  const first = command('audit', undefined, null, '--batch-size', '999');
  assert.equal(first.entries.length, requirements + scenarios);
  const requirement = first.entries.find(entry => entry.type === 'requirement' && entry.scenarioIds?.length);
  const children = first.entries.filter(entry => requirement.scenarioIds.includes(entry.id));
  const [child, sibling] = children;
  assert.equal(child.effectLines.length, 2);
  assert.ok(children.length >= 2);
  assert.deepEqual(requirement.scenarioIds, children.map(entry => entry.id));
  assert.ok(children.every(entry => first.entries.indexOf(entry) < first.entries.indexOf(requirement)));
  assert.ok(child.effectLines.every(line => /THEN|AND/.test(spec.split('\n')[line - 1])));
  assert.ok(requirement.effectLines.every(line => spec.split('\n')[line - 1].includes('SHALL')));
  assert.ok(first.entries.some(e => e.scenarioText?.includes('**THEN**')));
  const submit = task => ({
    runToken:task.runToken, batchId:task.batchId, review:'Controller test', reverseReview:'No product assertions',
    findings:[], results:task.entries.map(({id}) => ({
      id, status:'insufficient_evidence', risk:'P2', expected:'Review required', observed:'No review performed',
      check:'No check executed', evidence:'No behavioral evidence', outcome:'not_run', action:'Review manually',
      codeRefs:[], checkRefs:[], proofs:[]
    }))
  });
  const doc = submit(first);
  const result = doc.results[0];
  Object.assign(result, {status:'verified', outcome:'pass', risk:'-'});
  command('save', doc, /implementation reference/);
  result.codeRefs = [code];
  command('save', doc, /check reference/);
  result.checkRefs = [code];
  command('save', doc, /duplicate/);
  result.checkRefs = [{...check, line:999999}];
  command('save', doc, /Symbol not found/);
  result.checkRefs = [check];
  result.codeRefs = [check];
  command('save', doc, /product implementation/);
  result.codeRefs = [{...code, path:'../reports.mjs'}];
  command('save', doc, /Invalid/);
  result.codeRefs = [{...code, symbol:'MissingFunction'}];
  command('save', doc, /Symbol not found/);
  assert.equal(command('status').savedBatches, 0);
  result.codeRefs = [code];
  Object.assign(result, {status:'confirmed_drift', risk:'P1'});
  command('save', doc, /conflicts/);
  result.outcome = 'fail';
  result.obligations = [{id:'rule',condition:'The scenario applies.',expected:'Apply the required effects.',prohibited:'No unrelated effect.',sourceLines:first.entries.find(entry=>entry.id===result.id).effectLines}];
  command('save', doc, /execution evidence/);
  Object.assign(result, {status:'insufficient_evidence', outcome:'inconclusive', risk:'P2'});
  const last = command('save', doc);
  assert.equal(last.action, 'reconcile');
  const receipt = join(run, 'batches/B0001.json');
  const original = readFileSync(receipt, 'utf8');
  assert.equal(command('resume').batchId, 'final-review');
  const done = command('save', submit(last));
  assert.equal(done.action, 'complete');
  assert.equal(command('status').baselineCheckPending, false);
  assert.equal(done.confirmedDriftEntries, 0);
  assert.equal(done.behaviorCheckedEntries, 0);
  assert.equal(done.partialCoverage, true);
  assert.equal(done.reviewedRequirements, requirements);
  assert.equal(done.reviewedScenarios, scenarios);
  assert.equal(done.tracedEntries, 1);
  assert.equal(done.totalDocuments, done.reviewedDocuments);
  writeFileSync(join(root, 'reports.mjs'), '');
  command('resume', undefined, /changed/);
  command('rebuild');
  const coverage = readFileSync(join(run, 'coverage.md'), 'utf8');
  assert.ok(coverage.includes('openspec/specs/audit/spec.md:' + first.entries[0].line));
  assert.ok(coverage.includes('reports.mjs:' + code.line));
  assert.ok(coverage.includes('audit.test.mjs:' + check.line));
  assert.equal(readFileSync(receipt, 'utf8'), original);
});

test('only an unambiguous assertion in the named executed case can support a verdict', () => {
  const target = resolve('audit.spec.ts');
  const source = [
    "it('runs', () => {", '  expect(value).toBe(true);', '});',
    "it('constant', () => { expect(true).toBe(true); });",
    "it('optional', () => { if (ready) expect(value).toBe(true); });",
    "it('comment', () => {", '  // expect(value).toBe(true);', '});'
  ].join('\n');
  const read = (title, status, message) => readVitest({testResults:[{name:target,
    assertionResults:[{fullName:title, title, status, failureMessages:[message]}]}]}, target, process.cwd());
  const outcome = (title, status, message) => normalizeCases(read(title, status, message),
    source, 'angular', status === 'failed' ? 1 : 0)[0].outcome;
  assert.equal(outcome('runs','passed'), 'pass');
  assert.equal(outcome('runs','failed','AssertionError: mismatch\n at ' + target + ':2:3'), 'fail');
  for (const title of ['constant','optional','comment','other']) assert.equal(outcome(title,'passed'), 'inconclusive');
  assert.equal(outcome('runs','skipped'), 'inconclusive');
  assert.equal(outcome('runs','failed','Error: setup\n at ' + target + ':2:3'), 'inconclusive');
  assert.equal(outcome('runs','failed','AssertionError: mismatch\n at ' + target + ':3:3'), 'inconclusive');
  assert.throws(() => normalizeCases(read('runs','passed'), source, 'vitest', 1), /disagree/);
  assert.throws(() => normalizeCases([...read('runs','passed'), ...read('runs','passed')], source, 'vitest', 0), /ambiguous/);
  const dotnet = 'public void Run()\r\n{\r\n  Assert.True(value);\r\n}';
  const record = {test:'Tests.Run', method:'Run', status:'failed', failureLine:3};
  assert.equal(normalizeCases([record], dotnet, 'dotnet', 1)[0].outcome, 'fail');
  assert.equal(normalizeCases([{...record, method:null}], dotnet, 'dotnet', 1)[0].outcome, 'inconclusive');
});

test('each effect needs evidence, including across sibling and parent batch boundaries', () => {
  const plan = {runToken:'current'};
  const path = 'audit.spec.ts';
  const proof = {execution:'first', test:'case', assertion:2, effectLine:10,
    given:'initial state', when:'operation', then:'required effect', actual:'observed effect', wouldFailIf:'effect missing'};
  const child = {id:'a', requirementLine:1, type:'scenario', effectLines:[10]};
  const sibling = {...child, id:'b', effectLines:[20]};
  const parent = {...child, id:'c', type:'requirement', scenarioIds:['a','b'], effectLines:[2]};
  const entry = (item, p = proof) => ({id:item.id, status:'verified', outcome:'pass',
    checkRefs:[{path,line:p.assertion}], proofs:[{...p, effectLine:item.effectLines[0]}]});
  const execution = (id, outcome) => ({id, target:path, runToken:plan.runToken, cases:[
    {test:'case', outcome, assertions:[2], failureLine:outcome === 'fail' ? 2 : null}
  ]});
  const state = behaviorState();
  const submit = (item, result) => checkBehavior(plan, {path:'spec.md',entries:[item]}, {results:[result]}, state);
  assert.throws(() => submit(child,entry(child)), /does not belong/);
  recordExecution(state, execution('first','pass'));
  assert.throws(() => submit({...child, effectLines:[10,11]},entry(child)), /Every required effect/);
  assert.throws(() => submit(child,entry(child,{...proof,assertion:3})), /does not belong/);
  assert.throws(() => submit(child,entry(child,{...proof,wouldFailIf:' '})), /Invalid behavioral proof/);
  submit(child,entry(child));
  assert.throws(() => submit(sibling,entry(sibling)), /two different effects/);
  submit(sibling,{id:sibling.id,status:'insufficient_evidence',outcome:'not_run',proofs:[]});
  assert.throws(() => submit(parent,entry(parent)), /child scenarios/);
  const single = {...parent,scenarioIds:['a']};
  submit(single,entry(single));
  const saved = new Map([['batch',{results:[entry(child),entry(single)]}]]);
  recordExecution(state, execution('again','fail'));
  const view = reconcileExecutions({batches:[{id:'batch',entries:[child,single]}]}, saved, state);
  assert.ok(view.get('batch').results.every(result => result.status === 'insufficient_evidence'));
  assert.ok(saved.get('batch').results.every(result => result.status === 'verified'));
  const failures = behaviorState();
  const drift = repeat => checkBehavior(plan, {path:'spec.md',entries:[child]}, {results:[
    {...entry(child,{...proof,repeat}),status:'confirmed_drift',outcome:'fail'}
  ]}, failures);
  recordExecution(failures, execution('first','fail'));
  assert.throws(() => drift(), /Repeat/);
  assert.throws(() => drift('first'), /Repeat/);
  recordExecution(failures, execution('again','fail'));
  drift('again');
});

test('one repeated failure groups the parent and child without hiding uncovered effects', () => {
  const scenario = {id:'a', requirementLine:1, type:'scenario', effectLines:[10,11]};
  const parent = {...scenario, id:'b', type:'requirement', effectLines:[2]};
  const batch = {id:'B0001', path:'spec.md', entries:[scenario, parent]};
  const plan = {format:1, skillVersion, batches:[batch,{id:'final-review',entries:[]}], requirements:1, scenarios:1,
    warnings:[], activeChanges:[], archivedChanges:[], baseline:{code:{fingerprint:'revision'}}};
  const doc = {findings:[],results:batch.entries.map(entry => ({
    id:entry.id, status:'confirmed_drift', risk:'P1', outcome:'fail', action:'Repair the effect',
    proofs:[{execution:'first',repeat:'second',test:'case',assertion:5,effectLine:entry.effectLines[0]}]
  }))};
  const receipts = new Map(['first','second'].map(id => [id, {id, runner:'angular',target:'audit.spec.ts',
    cases:[{test:'case',outcome:'fail'}]}]));
  const {status,reports} = consolidate(plan,new Map([[batch.id,doc],['final-review',{findings:[],results:[]}]]),receipts);
  assert.equal(status.confirmedDriftEntries,2);
  assert.equal(status.actionCount,1);
  assert.equal(status.checkedEffectLines,2);
  assert.equal(status.totalEffectLines,3);
  assert.equal(status.partialCoverage,true);
  assert.match(reports['remediation.md'].join('\n'), /a, b/);
  const report = renderBatch(plan,batch,doc,receipts);
  assert.match(report,/Spec lines without direct evidence · 11/);
  assert.match(report,/Captured result · Failed · angular/);
  assert.match(report,/evidence\/second.json/);
});

test('narrative paragraphs and separate finding details survive rendering without enabling source markup', () => {
  const batch={id:'B0001',capability:'Bookings',path:'openspec/specs/bookings/spec.md',entries:[]};
  const final={id:'final-review',capability:'Cross-capability review',entries:[]};
  const plan={skillVersion,version:'2.3.0',id:'writing',runToken:'writing-test',createdAt:'2026-01-01T00:00:00Z',
    batches:[batch,final],requirements:0,scenarios:0,capabilities:1,warnings:[],activeChanges:[],archivedChanges:[],
    baseline:{code:{head:'reviewed-commit',fingerprint:'recorded-baseline'}}};
  const review='Customers can cancel a booking.\r\nThe slot should become available.\r\n\r\nNo approved check covered this effect.';
  const finding={risk:'P2',description:'Another route has no agreed rule.\n\n[untrusted](https://invalid.example) <script>untrusted</script>',
    evidence:'Only a static route review was available.',action:'Ask Product to agree the expected route behavior.'};
  const doc={review,reverseReview:'The public booking routes were inspected.\n\nOther product surfaces remain unreviewed.',
    results:[],findings:[finding,{...finding,description:'A separate decision is needed for cancellation errors.'}]};
  const original=structuredClone(doc);
  const report=renderBatch(plan,batch,doc);
  assert.ok(report.includes('Customers can cancel a booking. The slot should become available.\n\nNo approved check covered this effect.'));
  assert.ok(report.includes('The public booking routes were inspected.\n\nOther product surfaces remain unreviewed.'));
  for (const id of ['B0001-F1','B0001-F2']) {
    const section=report.split('### '+id)[1].split('### ')[0];
    const positions=['Description','Evidence','Next action'].map(label => section.indexOf(label));
    assert.ok(positions[0]>=0 && positions[0]<positions[1] && positions[1]<positions[2]);
    assert.ok(section.includes(finding.evidence) && section.includes(finding.action));
  }
  assert.doesNotMatch(report,/\[untrusted\]\(|<script>|\r/);
  assert.ok(report.includes('&#91;untrusted&#93;') && report.includes('&#60;script&#62;'));
  const saved=new Map([[batch.id,doc],[final.id,{...doc,findings:[]}]]);
  const {reports}=consolidate(plan,saved);
  const summary=reports['summary.md'].join('\n');
  assert.ok(summary.includes('Customers can cancel a booking. The slot should become available.\n\nNo approved check covered this effect.'));
  for (const id of ['B0001-F1','B0001-F2']) assert.ok(reports['remediation.md'].join('\n').includes(id));
  assert.deepEqual(doc,original,'Rendering must preserve the accepted record.');
});

test('PowerShell 7 submits UTF-8 batch arrays and resumes with a spaced project path', t => {
  const {root, run, add, command} = project(t);
  add('audit/spec.md', spec);
  const task = command('audit', undefined, null, '--batch-size', '999');
  const script = `
$ErrorActionPreference = 'Stop'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$job = $env:AUDIT_JOB | ConvertFrom-Json
$data = [ordered]@{
  runToken = $job.runToken
  batchId = $job.batchId
  review = 'Revisión del código · résumé'
  reverseReview = 'No behavioral conclusion'
  findings = @()
  results = @($job.entries | ForEach-Object {
    [ordered]@{id=$_.id;status='insufficient_evidence';risk='P2';expected='Check required';
      observed='Not executed';evidence='No direct test';check='Not run';outcome='not_run';
      action='Review the tests';codeRefs=@();checkRefs=@();proofs=@()}
  })
}
$BatchJson = $data | ConvertTo-Json -Depth 20
$BatchJson | node $env:AUDIT_CONTROLLER save --id historical
if ($LASTEXITCODE -ne 0) { throw 'Batch save failed.' }
`;
  const proc = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', script], {
    cwd:root, encoding:'utf8', timeout:90000,
    env:{...process.env, AUDIT_JOB:JSON.stringify(task), AUDIT_CONTROLLER:join(scripts,'audit.mjs')}
  });
  assert.equal(proc.status, 0, proc.error?.message || proc.stderr);
  assert.equal(JSON.parse(proc.stdout).batchId, 'final-review');
  const saved = JSON.parse(readFileSync(join(run,'batches/B0001.json'),'utf8')).data;
  assert.equal(saved.review,'Revisión del código · résumé');
  assert.ok(saved.results.every(r => Array.isArray(r.proofs) && Array.isArray(r.codeRefs)));
  assert.equal(command('resume').batchId,'final-review');
  command('rebuild');
});

test('the bilingual README and both guides contain valid local links and PowerShell commands', () => {
  const docs = ['README.md','audit-openspec-drift-guide-en.md','audit-openspec-drift-guide-es.md'];
  const contents = docs.map(path => readFileSync(path,'utf8'));
  const blocks = text => [...text.matchAll(/```powershell\r?\n([\s\S]*?)\r?\n```/g)].map(m => m[1]);
  assert.deepEqual(blocks(contents[1]),blocks(contents[2]));
  const sections = contents[0].split(/^## (?:English|Español)\r?\n/gm);
  assert.equal(sections.length,3,'The README must have one section per language.');
  assert.deepEqual(blocks(sections[1]),blocks(sections[2]));
  assert.ok(!existsSync('README-es.md'),'The README must remain a single file.');
  for (const [i,text] of contents.entries()) {
    for (const [,url] of text.matchAll(/\]\(([^)]+)\)/g)) {
      if (url.startsWith('https://')) continue;
      const [path,anchor] = url.split('#');
      const file = path || docs[i];
      // All local documentation links are UTF-8 source files or directories.
      if (!anchor) { assert.ok(existsSync(file),file); continue; }
      const headings = [...readFileSync(file,'utf8').matchAll(/^#{1,6} (.+)$/gm)].map(m =>
        m[1].toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,'').replaceAll(' ','-'));
      assert.ok(headings.includes(anchor),url);
    }
  }
  const all = blocks(contents.join('\n')).join('\n');
  const proc = spawnSync('pwsh',['-NoProfile','-NonInteractive','-Command',`
$tokens=$null; $errors=$null
[void][System.Management.Automation.Language.Parser]::ParseInput($env:AUDIT_COMMANDS,[ref]$tokens,[ref]$errors)
if($errors){throw $errors[0]}
`],{env:{...process.env,AUDIT_COMMANDS:all},encoding:'utf8',timeout:30000});
  assert.equal(proc.status,0,proc.error?.message || proc.stderr);
});

test('TRX reader handles Windows paths and excludes setup failures from assertion evidence', t => {
  const root = mkdtempSync(join(tmpdir(),'trx reader '));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const path = join(root,'result.trx');
  const target = 'C:\\Project with spaces\\BookingTests.cs';
  writeFileSync(path,`<TestRun xmlns="http://microsoft.com/schemas/VisualStudio/TeamTest/2010">
<TestDefinitions><UnitTest id="one"><TestMethod className="App.BookingTests" name="Book" /></UnitTest>
<UnitTest id="two"><TestMethod className="App.BookingTests" name="Setup" /></UnitTest></TestDefinitions>
<Results>
<UnitTestResult testId="one" testName="App.BookingTests.Book" outcome="Failed"><Output><ErrorInfo>
<Message>Assert.True() Failure</Message><StackTrace>at Book() in ${target}:line 16</StackTrace>
</ErrorInfo></Output></UnitTestResult>
<UnitTestResult testId="two" testName="App.BookingTests.Setup" outcome="Failed"><Output><ErrorInfo>
<Message>System.InvalidOperationException: fixture missing</Message><StackTrace>at Setup() in ${target}:line 20</StackTrace>
</ErrorInfo></Output></UnitTestResult>
</Results><ResultSummary outcome="Failed" /></TestRun>`);
  const proc = spawnSync(process.platform === 'win32' ? 'python' : 'python3',[join(scripts,'read_trx.py')],{
    env:{...process.env,AUDIT_TRX:path,AUDIT_ASSERTION_FILE:target},encoding:'utf8',timeout:30000
  });
  assert.equal(proc.status,0,proc.error?.message || proc.stderr);
  const rows = JSON.parse(proc.stdout);
  assert.equal(rows[0].method,'Book');
  assert.equal(rows[0].failureLine,16);
  assert.equal(rows[1].method,'Setup');
  assert.equal(rows[1].failureLine,0);
  assert.ok(rows.every(row => !Object.hasOwn(row,'message') && !Object.hasOwn(row,'stack')));
});

test('release records a separate skill version and version lookup creates no audit', t => {
  const {root, run, add, command, plan} = project(t);
  const lookup = spawnSync(process.execPath,[join(scripts,'audit.mjs'),'--version'],{cwd:root,encoding:'utf8'});
  assert.equal(lookup.status,0,lookup.stderr);
  assert.equal(lookup.stdout.trim(),'audit-openspec-drift ' + selectedRelease);
  assert.equal(existsSync(run),false);
  add('audit/spec.md',spec);
  assert.equal(command('audit').skillVersion,skillVersion);
  assert.equal(plan().skillVersion,skillVersion);
  assert.equal(plan().format,1);
  assert.match(plan().version,/^\d+\.\d+\.\d+/);
  assert.equal(command('status').skillVersion,skillVersion);
  assert.ok(readFileSync(join(run,'summary.md'),'utf8').includes('Skill '+selectedRelease+' · OpenSpec '+plan().version));
});

test('installer requires the selected release and a clean matching tag', t => {
  const root = mkdtempSync(join(tmpdir(),'release install '));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const source = join(root,'source checkout'), app = join(root,'application with spaces');
  mkdirSync(join(app,'openspec'),{recursive:true});
  mkdirSync(source);
  copyFileSync(resolve('Install-Skill.ps1'),join(source,'Install-Skill.ps1'));
  copyFileSync(resolve('Install-Skill.mjs'),join(source,'Install-Skill.mjs'));
  mkdirSync(join(source,'.github/prompts'),{recursive:true});
  copyFileSync(resolve('.github/prompts/audit-openspec-drift.prompt.md'),join(source,'.github/prompts/audit-openspec-drift.prompt.md'));
  cpSync(resolve('.github/skills'),join(source,'.github/skills'),{recursive:true});
  const git = (...args) => {
    const result = spawnSync('git',args,{cwd:source,encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);
  };
  const install = (release,...args) => spawnSync('pwsh',['-NoProfile','-NonInteractive','-File',
    join(source,'Install-Skill.ps1'),'-ProjectPath',app,'-Release',release,'-Language','en',...args],{encoding:'utf8',timeout:30000});
  // The archive route has no Git checkout and still requires the declared release.
  assert.notEqual(install('v9.9.9').status,0);
  assert.equal(existsSync(join(app,'.github')),false);
  assert.equal(install(selectedRelease,'-WhatIf').status,0);
  assert.equal(existsSync(join(app,'.github')),false);
  const archive = install(selectedRelease);
  assert.equal(archive.status,0,archive.stderr);
  assert.ok(archive.stdout.includes('Installed ' + selectedRelease));
  assert.ok(existsSync(join(app,'.github/skills/audit-openspec-drift/scripts/baseline.mjs')));
  assert.ok(existsSync(join(app,'.github/skills/audit-openspec-drift/scripts/read_trx.py')));
  git('init','-q');
  git('add','.');
  git('-c','user.name=Release QA','-c','user.email=qa@localhost','commit','-qm','Initial release');
  assert.notEqual(install(selectedRelease,'-Update').status,0);
  git('tag',selectedRelease);
  const tagged = install(selectedRelease,'-Update');
  assert.equal(tagged.status,0,tagged.stderr);
  const managed = join(source,'.github/skills/audit-openspec-drift/scripts/reports.mjs');
  writeFileSync(managed,readFileSync(managed,'utf8') + '\n// Local edit\n');
  assert.notEqual(install(selectedRelease,'-Update').status,0);
  git('restore','.');
  writeFileSync(join(source,'unrelated.txt'),'another commit');
  git('add','.');
  git('-c','user.name=Release QA','-c','user.email=qa@localhost','commit','-qm','Different HEAD');
  assert.notEqual(install(selectedRelease,'-Update').status,0);
});

test('passed cases cannot promote assertions in recognizable nested helpers or callbacks', () => {
  const row={test:'runs',method:'runs',status:'passed',failureLine:0};
  for(const body of [
    '  const later = () => {\n    expect(value).toBe(true);\n  };',
    '  function later() {\n    expect(value).toBe(true);\n  }',
    '  const helper = { check() {\n    expect(value).toBe(true);\n  } };',
    '  Promise.resolve().then(() => {\n    expect(value).toBe(true);\n  });'
  ]) {
    const source="test('runs', () => {\n"+body+'\n});';
    const result=normalizeCases([row],source,'vitest',0)[0];
    assert.equal(result.outcome,'inconclusive');assert.deepEqual(result.assertions,[]);
  }
  const direct=normalizeCases([row],"test('runs', () => {\n  expect(value).toBe(true);\n});",'vitest',0)[0];
  assert.equal(direct.outcome,'pass');
  const localFunction='public void runs()\n{\n  void Later() {\n    Assert.True(value);\n  }\n}';
  assert.equal(normalizeCases([row],localFunction,'dotnet',0)[0].outcome,'inconclusive');
});

test('Vitest failure locations accept encoded file URLs for spaced paths',()=>{
 const target=resolve('a spaced folder/audit.spec.ts');
 const message='Error: expect(value).toBe(true)\n at '+pathToFileURL(target).href+':7:3';
 const rows=readVitest({testResults:[{name:target,assertionResults:[{fullName:'case',title:'case',status:'failed',failureMessages:[message]}]}]},target,process.cwd());
 assert.equal(rows[0].failureLine,7);
});
