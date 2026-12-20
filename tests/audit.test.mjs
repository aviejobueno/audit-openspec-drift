// Run from the repository root with Node.js and OpenSpec 2.3.0 on PATH.
// Exercise the shipped specification in temporary workspaces, never a user's files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const scripts = resolve('.github/skills/audit-openspec-drift/scripts');
const spec = readFileSync('openspec/specs/audit-openspec-drift/spec.md', 'utf8');
const count = prefix => spec.split('\n').filter(line => line.startsWith(prefix)).length;
const requirements = count('### Requirement:');
const scenarios = count('#### Scenario:');

function project(t) {
  const root = mkdtempSync(join(tmpdir(), 'audit-openspec-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  mkdirSync(join(root, 'openspec/changes/archive'), {recursive:true});
  const run = join(root, '.audit-openspec-runs/historical');
  function add(name, text) {
    const path = join(root, 'openspec/specs', name);
    mkdirSync(dirname(path), {recursive:true});
    writeFileSync(path, text);
  }
  function command(action, input, failure, ...args) {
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
  add('legacy.MD', spec);
  add('notes.md', '');
  add('draft/spec.md', '**Scenario: Legacy title**\n');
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
  assert.ok(first.entries.some(e => e.scenarioText?.includes('**THEN**')));
  const submit = task => ({
    runToken:task.runToken, batchId:task.batchId, review:'Controller test', reverseReview:'No product assertions',
    findings:[], results:task.entries.map(({id}) => ({
      id, status:'insufficient_evidence', risk:'P2', expected:'Review required', observed:'No review performed',
      check:'No check executed', evidence:'No behavioral evidence', outcome:'not_run', action:'Review manually',
      codeRefs:[], checkRefs:[]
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
  const last = command('save', doc);
  assert.equal(last.action, 'reconcile');
  const receipt = join(run, 'batches/B0001.json');
  const original = readFileSync(receipt, 'utf8');
  assert.equal(command('resume').batchId, 'final-review');
  const done = command('save', submit(last));
  assert.equal(done.action, 'complete');
  assert.equal(done.confirmedDriftEntries, 1);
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
