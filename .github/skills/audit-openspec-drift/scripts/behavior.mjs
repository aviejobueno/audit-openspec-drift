import { translator } from './localization.mjs';
// Only explicit observe commands may run tests. Never execute a command supplied in a spec or submission.
import { createHash, randomUUID } from 'node:crypto';
import { existsSync,lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkMutationProof } from './mutations.mjs';

const sha = data => createHash('sha256').update(data).digest('hex');
const isName = name => typeof name === 'string' && name.trim() && name.length <= 512 && !/[\x00-\x1f]/.test(name);
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function projectFile(project, path) {
  if (!isName(path) || /[:\\*?[\]{}!]/.test(path)) throw Error('Use a relative project path with forward slashes.');
  let file = project;
  for (const part of path.split('/')) {
    if (!part || part === '.' || part === '..' || part.startsWith('-') || /[ .]$/.test(part) ||
        /^(?:\.git|\.audit-openspec-runs|node_modules|openspec)$/i.test(part)) throw Error('Invalid test path.');
    file = join(file, part);
    if (lstatSync(file).isSymbolicLink()) throw Error('Test paths cannot traverse links.');
  }
  if (!lstatSync(file).isFile()) throw Error('Expected a regular project file.');
  return file;
}

function readTrx(path, target) {
  const script = fileURLToPath(new URL('./read_trx.py', import.meta.url));
  const result = spawnSync(process.platform === 'win32' ? 'python' : 'python3', [script], {
    windowsHide:true, timeout:30000, maxBuffer:16 * 1024 * 1024, encoding:'utf8',
    env:{...process.env, AUDIT_TRX:path, AUDIT_ASSERTION_FILE:target}
  });
  if (result.status !== 0 || result.error) throw Error('Cannot read the completed TRX result with Python 3.');
  return JSON.parse(result.stdout);
}

export function readVitest(report, target, cwd) {
  if (!Array.isArray(report?.testResults)) throw Error('Invalid Vitest JSON report.');
  const suites = report.testResults.filter(s => typeof s.name === 'string' && resolve(cwd, s.name) === target);
  if (suites.length !== 1) throw Error('Expected exactly one result suite for the requested test file.');
  return suites[0].assertionResults.map(test => {
    const message = test.failureMessages?.[0] || '';
    const diagnostic=message.replace(/file:\/\/[^\s)]+/g,value=>{try{return decodeURI(value);}catch{return value;}});
    const line = /^(?:AssertionError|Error: expect\()/i.test(message)
      ? diagnostic.replaceAll('\\', '/').match(new RegExp(escape(target.replaceAll('\\', '/')) + ':(\\d+):\\d+'))
      : null;
    return {test:test.fullName, method:test.title, status:test.status, failureLine:Number(line?.[1] || 0)};
  });
}

// Bind an executed case to an actual assertion in its own source block.
// Ambiguous, parameterized or dynamically generated cases may need manual review.
function testRange(lines, method, dotnet) {
  if (!isName(method)) return null;
  const name = escape(method);
  const declaration = dotnet
    ? new RegExp('^\\s*(?:public|internal)\\s+.*\\b' + name + '\\s*\\(')
    : new RegExp('^\\s*(?:it|test)\\s*\\(\\s*([\\x60\\x22\\x27])' + name + '\\1\\s*,');
  const matches = lines.flatMap((line, i) => declaration.test(line) ? [i] : []);
  if (matches.length !== 1) return null;
  const first = matches[0];
  const indent = lines[first].match(/^\s*/)[0];
  const close = dotnet ? /^\s*}\s*$/ : /^\s*}\s*\)\s*;?\s*$/;
  let last = first;
  if (!(dotnet ? /}\s*$|=>.+;\s*$/ : /}\s*\)\s*;?\s*$/).test(lines[first])) {
    last = lines.findIndex((line, i) => i > first && close.test(line) && line.match(/^\s*/)[0] === indent);
    if (last < 0) return null;
  }
  return {first:first + 1, last:last + 1};
}

export function normalizeCases(rows, source, runner, exitCode) {
  if (!Array.isArray(rows) || !rows.length || ![0, 1].includes(exitCode))
    throw Error('No usable test case results. Check the runner, filters and setup.');
  const lines = source.split(/\r?\n/);
  const dotnet = runner === 'dotnet';
  const names = new Set();
  const failed = rows.some(row => row.status === 'failed');
  if (failed !== (exitCode === 1)) throw Error('Runner exit code and test results disagree.');
  return rows.map(({test, method, status, failureLine}) => {
    if (!isName(test) || names.has(test)) throw Error('Missing or ambiguous test name. Narrow the test target.');
    names.add(test);
    const range = testRange(lines, method, dotnet);
    const assertions = [];
    if (range) {
      // A passed case cannot tell us which conditional branches ran.
      const block = lines.slice(range.first - 1, range.last).join('\n');
      const conditional = /\b(?:if|for|while|switch|catch|return|skipIf|runIf)\b|&&|\|\||\/\*/.test(block);
      // A passed case does not prove that a nested function/callback was invoked.
      // Keep these layouts inconclusive until the reviewer has a supported direct assertion.
      const body=block.slice(block.indexOf('{')+1);
      const nested = /=>|\b(?:function|class|delegate)\b/.test(body) ||
        /(?:^|[{};,])\s*(?:async\s+)?[A-Za-z_$][\w$]*\s*\([^;\n]*\)\s*\{/m.test(body) ||
        (dotnet && /^\s*(?!(?:await|return|throw|using)\b)(?:(?:static|async)\s+)*(?:[\w.<>,?\[\]]+\s+)+\w+\s*\([^;\n]*\)\s*(?:\{|=>)/m.test(body));
      for (let n = range.first; n <= range.last; n++) {
        const line = lines[n - 1];
        if (/^\s*(?:\/\/|\/\*|\*)/.test(line)) continue;
        const assertion = dotnet
          ? /\b(?:Assert\.\w+|Should\(\)\.\w+)\s*\(/
          : /\bexpect\s*\(.+\)\s*\.(?:(?:not|resolves|rejects)\.)?to\w+\s*\(/;
        if (!assertion.test(line) || (status === 'passed' && (conditional || nested))) continue;
        // Reject commented, multiple or constant-only checks on a single line.
        const position = line.search(assertion);
        const prefix = line.slice(0, position);
        if (prefix.includes('//') || prefix.includes('?') || assertion.test(line.slice(position + 1))) continue;
        if (/\bexpect\s*\(\s*(?:true|false|null|undefined|\d+|(['"])[^'"]*\1)\s*\)/.test(line) ||
            /\bAssert\.(?:True|False|Null|NotNull)\s*\(\s*(?:true|false|null)\s*[,)]/.test(line)) continue;
        assertions.push(n);
      }
    }
    const outcome = status === 'passed' && assertions.length ? 'pass'
      : status === 'failed' && assertions.includes(failureLine) ? 'fail' : 'inconclusive';
    return {test,status,outcome,assertions,failureLine:outcome==='fail'?failureLine:null,reasonCode:outcome!=='inconclusive'?null:['skipped','pending','disabled','notexecuted'].includes(status)?'skipped':!range?'ambiguous_test':'assertion_not_mapped'};
  });
}

export function observe(plan, dir, {runner, project, target}) {
  if (!['dotnet', 'angular', 'vitest'].includes(runner))
    throw Object.assign(Error('Choose an approved local runner with --runner dotnet, angular or vitest.'),{reasonCode:'unsupported_runner'});
  const projectPath = projectFile(plan.project, project);
  const testPath = projectFile(plan.project, target);
  const cwd = dirname(projectPath);
  const testFile = relative(cwd, testPath).split(sep).join('/');
  if (testFile.startsWith('../')) throw Error('The test file must be inside the test project.');
  const dotnet = runner === 'dotnet';
  const angular = runner === 'angular';
  const config = angular ? 'angular.json' : 'package.json';
  if (dotnet ? !/\.csproj$/i.test(project) || !/^[a-zA-Z_]\w*\.cs$/.test(basename(target))
    : basename(project) !== config || !/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(target))
    throw Error('Invalid project or test file for the selected runner.');
  const source = readFileSync(testPath, 'utf8');
  if (dotnet && !new RegExp('\\bclass\\s+' + basename(target, '.cs') + '\\b').test(source))
    throw Error('Expected the test class to match the file name. Record the gap.');
  const temp = mkdtempSync(join(dir, 'capture-'));
  try {
    const path = join(temp, dotnet ? 'result.trx' : 'result.json');
    const executable = dotnet ? 'dotnet' : process.execPath;
    const args = dotnet
      ? ['test', basename(project), '--no-restore', '--filter', 'FullyQualifiedName~' + basename(target, '.cs'),
          '--logger', 'trx;LogFileName=result.trx', '--results-directory', temp]
      : angular
        ? [join(cwd, 'node_modules/@angular/cli/bin/ng.js'), 'test', '--watch=false',
            '--include=' + testFile, '--reporters=json', '--output-file=' + path]
        : [join(cwd, 'node_modules/vitest/vitest.mjs'), 'run', testFile, '--reporter=json', '--outputFile=' + path];
    if(!dotnet&&!existsSync(args[0]))throw Object.assign(Error('The selected local runner is not installed. Do not install dependencies during an audit.'),{reasonCode:'missing_dependency'});
    const started = new Date().toISOString();
    const proc = spawnSync(executable, args, {cwd, shell:false, windowsHide:true, stdio:'ignore',
      timeout:300000, env:{...process.env, CI:'true', NG_CLI_ANALYTICS:'false', DOTNET_CLI_TELEMETRY_OPTOUT:'1'}});
    if (proc.error || ![0,1].includes(proc.status) || !readdirSync(temp).includes(basename(path)))
      throw Object.assign(Error('Test runner did not produce a fresh report. Check installation, permissions and runner support. Record the gap.'),{reasonCode:proc.error?.code==='ENOENT'?'missing_dependency':proc.error||![0,1].includes(proc.status)?'environment_failure':'invalid_report',exitCode:proc.status});
    const stat = lstatSync(path);
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > 32 * 1024 * 1024) throw Error('Invalid test report.');
    const raw = readFileSync(path);
    let rows;try{rows=dotnet?readTrx(path,testPath):readVitest(JSON.parse(raw.toString('utf8')),testPath,cwd);}catch{throw Object.assign(Error('Cannot parse the completed test report.'),{reasonCode:'invalid_report'});}
    if (sha(readFileSync(testPath)) !== sha(source)) throw Error('The test source changed during execution.');
    return {id:randomUUID(), runToken:plan.runToken, runner, project, target, sourceHash:sha(source),
      started, command:{executable:dotnet?'dotnet':'node',args},exitCode:proc.status, reportHash:sha(raw), cases:normalizeCases(rows, source, runner, proc.status)};
  } finally {
    // Only the unique scratch directory created above can be removed.
    rmSync(temp, {recursive:true, force:true});
  }
}

// Evidence is read from the controller's own receipts. A submission cannot set
// the measured outcome, substitute a suite exit code, or name an arbitrary log.
export function behaviorState() {
  return {receipts:new Map(), mutations:new Map(), claimed:new Map(), verdicts:new Map(), outcomes:new Map(), conflicts:new Set()};
}

const targetKey = target => process.platform === 'win32' ? target.toLowerCase() : target;
const caseKey = (receipt, name) => JSON.stringify([targetKey(receipt.target), name]);

export function recordExecution(state, receipt) {
  state.receipts.set(receipt.id, receipt);
  for (const item of receipt.cases) {
    const key = caseKey(receipt, item.test);
    const value = JSON.stringify([receipt.sourceHash, item.outcome, item.failureLine]);
    if (state.outcomes.has(key) && state.outcomes.get(key) !== value) state.conflicts.add(key);
    state.outcomes.set(key, value);
  }
}

// A later run can contradict an earlier batch. Preserve its immutable submission
// but withdraw affected verdicts, including verified parents, in current reports.
export function reconcileExecutions(plan, saved, state) {
  if (!state.conflicts.size) return saved;
  const t=translator(plan);
  const view = new Map(), withdrawn = new Set();
  for (const batch of plan.batches) {
    const doc = saved.get(batch.id);
    if (!doc) continue;
    const results = new Map(doc.results.map(r => [r.id, r]));
    for (const entry of batch.entries) {
      const result = results.get(entry.id);
      if (!result.proofs?.some(p => state.conflicts.has(caseKey(state.receipts.get(p.execution), p.test))) &&
          !(result.status === 'verified' && entry.scenarioIds?.some(id => withdrawn.has(id)))) continue;
      withdrawn.add(entry.id);
      state.verdicts.set(entry.id, 'insufficient_evidence');
      results.set(entry.id, {...result, status:'insufficient_evidence', outcome:'inconclusive', proofs:[],
        reasonCode:plan.featureSchema?'conflicting_execution':result.reasonCode,risk:result.risk === '-' ? 'P2' : result.risk, observed:t('Conflicting executions invalidate the previous conclusion.'),
        evidence:t('Review the saved execution records and the original batch JSON.'),
        action:t('Investigate inconsistent results and repeat the audit with a fresh ID.')});
    }
    view.set(batch.id, {...doc, results:[...results.values()]});
  }
  return view;
}

export function checkBehavior(plan, batch, doc, {receipts, mutations, claimed, verdicts, accept, conflicts}) {
  function remember(path, result, entry) {
    verdicts.set(result.id, result.status);
    for (const proof of result.proofs || []) {
      const receipt = receipts.get(proof.execution);
      if (!receipt || receipt.runToken !== plan.runToken) throw Error('Missing execution for ' + result.id);
      const key = JSON.stringify([targetKey(receipt.target), proof.test, proof.assertion]);
      const owner = path + ':' + entry.requirementLine;
      const used = claimed.get(key) || {owner, lines:new Map()};
      if (used.owner !== owner || (used.lines.has(entry.type) && used.lines.get(entry.type) !== proof.effectLine))
        throw Error('An assertion cannot establish two different effects. Check ' + result.id);
      used.lines.set(entry.type, proof.effectLine);
      claimed.set(key, used);
    }
  }
  const results = new Map(doc.results.map(result => [result.id, result]));
  for (const entry of batch.entries) {
    const result = results.get(entry.id);
    const {id, status, proofs} = result;
    const conclusive = status === 'verified' || status === 'confirmed_drift';
    if (!Array.isArray(proofs) || conclusive !== (proofs.length > 0))
      throw Error('Conclusive results need direct execution evidence. Use proofs: [] for unresolved entries · ' + id);
    if (!conclusive && ['pass','fail'].includes(result.outcome))
      throw Error('Record a missing or indirect check as not_run or inconclusive · ' + id);
    const covered = new Set();
    let reproduced = false;
    for (const proof of proofs) {
      const fields = ['execution','test','given','when','then','actual','wouldFailIf'];
      if (!proof || fields.some(k => !isName(proof[k])) ||
          Object.keys(proof).some(k => ![...fields,'effectLine','assertion','repeat','obligation','mutation'].includes(k)) ||
          !entry.effectLines?.includes(proof.effectLine))
        throw Error('Invalid behavioral proof or unknown spec effect line · ' + id);
      const receipt = receipts.get(proof.execution);
      const item = receipt?.cases.find(record => record.test === proof.test);
      if (!item || receipt.runToken !== plan.runToken || !item.assertions.includes(proof.assertion) ||
          !result.checkRefs.some(ref => ref.path === receipt.target && ref.line === proof.assertion))
        throw Error('The cited assertion does not belong to this executed test · ' + id);
      if (accept && sha(readFileSync(projectFile(plan.project, receipt.target))) !== receipt.sourceHash)
        throw Error('Test file changed after execution · ' + id);
      if (accept && conflicts.has(caseKey(receipt, proof.test)))
        throw Error('Conflicting executions. Record inconclusive evidence · ' + id);
      checkMutationProof(plan, result, entry, proof, receipt, mutations);
      if (item.outcome === 'fail') {
        const second = receipts.get(proof.repeat);
        if (!second || second.id === receipt.id || second.runToken !== plan.runToken ||
            second.runner !== receipt.runner || second.project !== receipt.project ||
            second.target !== receipt.target || second.sourceHash !== receipt.sourceHash ||
            item.failureLine !== proof.assertion || !second.cases.some(other =>
              other.test === item.test && other.outcome === 'fail' && other.failureLine === proof.assertion))
          throw Error('Repeat the same failing assertion in a separate approved execution · ' + id);
        reproduced = true;
      } else if (item.outcome !== 'pass' || proof.repeat != null) {
        throw Error('Skipped, ambiguous or non-assertion results cannot establish behavior · ' + id);
      }
      covered.add(proof.effectLine);
    }
    if (status === 'verified') {
      if (reproduced || !entry.effectLines?.length || entry.effectLines.some(line => !covered.has(line)))
        throw Error('Every required effect must pass before verification · ' + id);
      if (entry.scenarioIds?.some(child => verdicts.get(child) !== 'verified'))
        throw Error('Verify all child scenarios before verifying their requirement · ' + id);
    }
    if (status === 'confirmed_drift' && !reproduced)
      throw Error('No repeated assertion failure for ' + id);
    remember(batch.path, result, entry);
  }
}
