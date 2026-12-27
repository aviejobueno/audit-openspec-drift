import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkBehavior, behaviorState } from './behavior.mjs';

const labels = {
  verified: 'Verified',
  confirmed_drift: 'Confirmed drift',
  suspected_drift: 'Suspected drift',
  insufficient_evidence: 'Insufficient evidence',
  decision_required: 'Decision required'
};
const risks = ['P0', 'P1', 'P2', 'P3'];
const outcomes = ['pass', 'fail', 'not_run', 'inconclusive'];

function requireText(obj, keys) {
  for (const key of keys) {
    if (typeof obj?.[key] !== 'string' || !obj[key].trim() || obj[key].length > 6000)
      throw Error('Invalid text for ' + key + ' in ' + (obj?.id || 'the batch') + '.');
  }
}
function checkKeys(obj, keys) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || Object.keys(obj).some(k => !keys.includes(k)))
    throw Error('Invalid response object or unexpected fields.');
}
// Check references on acceptance, never on a historical report rebuild. The
// underlying revision may be unavailable by the time a report is regenerated.
function validateRefs(result, project, cache) {
  const {codeRefs, checkRefs, status, id} = result;
  const conclusive = status === 'verified' || status === 'confirmed_drift';
  if (!Array.isArray(codeRefs) || !Array.isArray(checkRefs))
    throw Error('Provide codeRefs and checkRefs arrays for ' + id);
  if ((conclusive || status === 'suspected_drift') && !codeRefs.length)
    throw Error('A concrete implementation reference is required for ' + id);
  if (conclusive && !checkRefs.length)
    throw Error('A reproducible check reference is required for ' + id);
  // A test exercising a feature cannot take the place of the implementation.
  const testPath = /(?:^|\/)(?:__tests__|(?:[^/]+\.)?tests?|specs?)\/|(?:[.-](?:test|spec)\.[^/]+)$/i;
  if (codeRefs.length && codeRefs.every(ref => testPath.test(ref?.path) || /Tests?\.cs$/.test(ref?.path)))
    throw Error('Cite the product implementation, not just its tests · ' + id);
  const seen = new Set();
  for (const ref of [...codeRefs, ...checkRefs]) {
    checkKeys(ref, ['path', 'line', 'symbol']);
    requireText(ref, ['path', 'symbol']);
    const {path, line, symbol} = ref;
    const parts = path.split('/');
    const key = (process.platform === 'win32' ? path.toLowerCase() : path) + ':' + line;
    if (!Number.isSafeInteger(line) || line < 1 || /[\\:\x00-\x1f]/.test(path) ||
        parts.some(part => !part || part === '.' || part === '..' || /[ .]$/.test(part)) ||
        /(^|\/)(\.git|openspec|\.audit-openspec-runs|node_modules|\.env[^/]*|\.npmrc|\.netrc|secrets?([./]|$)|[^/]*\.(pem|key|pfx|md|markdown)$)(\/|$)/i.test(path) ||
        !/^[\p{L}\p{N}_$.-]{2,120}$/u.test(symbol) || seen.has(key))
      throw Error('Invalid or duplicate project reference for ' + id + ' · ' + key);
    seen.add(key);
    if (!project) continue;
    if (!cache.has(path)) {
      let file = project;
      for (const part of parts) {
        file = join(file, part);
        if (lstatSync(file).isSymbolicLink()) throw Error('References cannot traverse links · ' + path);
      }
      const stat = lstatSync(file);
      if (!stat.isFile() || stat.size > 16 * 1024 * 1024)
        throw Error('Expected a local source file up to 16 MiB · ' + path);
      const content = readFileSync(file, 'utf8');
      if (content.includes('\0')) throw Error('Binary reference rejected · ' + path);
      cache.set(path, content.split(/\r\n?|\n/));
    }
    const text = cache.get(path)[line - 1];
    const name = symbol.replace(/[.$]/g, '\\$&');
    if (!text || !new RegExp('(?<![\\p{L}\\p{N}_$])' + name + '(?![\\p{L}\\p{N}_$])', 'u').test(text))
      throw Error('Symbol not found at ' + key + ' for ' + id + '. Check the file and 1-based line.');
  }
}
export function validate(plan, batch, doc, state = behaviorState()) {
  const {accept = false} = state;
  const cache = new Map();
  checkKeys(doc, ['runToken', 'batchId', 'review', 'reverseReview', 'results', 'findings']);
  if (doc.runToken !== plan.runToken || doc.batchId !== batch.id)
    throw Error('The run token or batch ID does not match the pending batch.');
  requireText(doc, ['review', 'reverseReview']);
  if (!Array.isArray(doc.results) || !Array.isArray(doc.findings))
    throw Error('Both results and findings must be arrays.');

  const missing = new Map(batch.entries.map(entry => [entry.id, entry]));
  const fields = ['expected', 'observed', 'evidence', 'check', 'action'];
  for (const result of doc.results) {
    const refs = ['codeRefs', 'checkRefs', 'proofs'];
    checkKeys(result, ['id', 'status', 'risk', 'outcome', ...fields, ...refs]);
    const entry = missing.get(result.id);
    if (!entry) throw Error('Duplicate or unknown entry ID.');
    missing.delete(result.id);
    requireText(result, fields);
    const {status, risk, outcome, id} = result;
    if (typeof status !== 'string' || !Object.hasOwn(labels, status) || !outcomes.includes(outcome))
      throw Error('Unknown status or outcome for ' + id);
    if (status === 'verified' ? risk !== '-' : !risks.includes(risk))
      throw Error('Use - for verified entries and P0 through P3 for all others. Check ' + id);
    if ((status === 'verified' && outcome !== 'pass') || (status === 'confirmed_drift' && outcome !== 'fail'))
      throw Error('The status conflicts with the check outcome for ' + id);
    if ((entry.type === 'document' || entry.empty) && ['verified', 'confirmed_drift'].includes(status))
      throw Error('An incomplete source needs manual review · ' + id);
    validateRefs(result, accept ? plan.project : null, cache);
  }
  if (missing.size) throw Error('Missing results for ' + [...missing.keys()].join(', '));
  for (const finding of doc.findings) {
    checkKeys(finding, ['risk', 'description', 'evidence', 'action']);
    requireText(finding, ['description', 'evidence', 'action']);
    if (!risks.includes(finding.risk)) throw Error('Each finding needs a risk rating from P0 to P3.');
  }
  checkBehavior(plan, batch, doc, state);
}

function md(value) {
  return String(value).replace(/[\r\n\t]+/g, ' ').replace(/&/g, '&amp;')
    .replace(/[<>|`\\*_[\]#!]/g, c => '&#' + c.charCodeAt(0) + ';');
}
// Keep editorial paragraphs in narrative sections without accepting embedded Markdown.
function prose(value) {
  return String(value).replace(/\r\n?/g, '\n').trim().split(/\n[ \t]*\n(?:[ \t]*\n)*/)
    .map(part => md(part.trim())).join('\n\n');
}
const row = (...cells) => '| ' + cells.join(' | ') + ' |';
const link = batch => '[Batch ' + batch.id + '](batches/' + batch.id + '.md)';
const metadata = plan => 'Skill v' + plan.skillVersion + ' · OpenSpec ' + plan.version + ' · ' + plan.createdAt + ' · Run ' + plan.runToken;
const revision = source => (source.head || 'no commit') + ' · Fingerprint ' + source.fingerprint.slice(0, 16);
const context = plan => [metadata(plan), '', 'Code · ' + revision(plan.baseline.code),
  ...(plan.gitProtection ? ['', 'Branch · ' + md(plan.gitProtection.branch)] : []),
  ...(plan.baseline.specs ? ['', 'Specs · ' + revision(plan.baseline.specs)] : [])];

function entries(batch, doc) {
  const results = new Map(doc?.results.map(result => [result.id, result]));
  return batch.entries.map(entry => [entry, results.get(entry.id)]);
}

function references(refs) {
  return refs?.length ? refs.map(ref => md(ref.path + ':' + ref.line + ' (' + ref.symbol + ')')).join(', ') : 'None cited';
}
function sourceLocation(batch, entry) {
  return md(batch.path + (entry.line ? ':' + entry.line : ''));
}

function measuredEffects(entry, result) {
  const required = entry.effectLines || [];
  const checked = new Set(result?.proofs?.map(proof => proof.effectLine));
  return {required, missing:required.filter(line => !checked.has(line))};
}

export function renderBatch(plan, batch, doc, receipts = new Map()) {
  const lines = ['# ' + batch.id + ' · ' + md(batch.capability), '', ...context(plan), '',
    '[Summary](../summary.md) · [Coverage](../coverage.md)', '', '## Review scope and limitations', '',
    prose(doc.review), '', '## Reverse review', '', prose(doc.reverseReview)];
  if (batch.path) lines.push('', 'Document · ' + md(batch.path));
  for (const [entry, result] of entries(batch, doc)) {
    lines.push('', '## ' + entry.id + ' · ' + md(entry.scenario), '',
      '**' + labels[result.status] + '**' + (result.risk !== '-' ? ' · ' + result.risk : ''), '',
      'Requirement · ' + md(entry.requirement), '',
      ...[
        '- Spec · ' + sourceLocation(batch, entry) + (entry.manual ? ' · Check applicability manually' : ''),
        '- Implementation · ' + references(result.codeRefs),
        '- Check locations · ' + references(result.checkRefs)
      ],
      '- Expected · ' + md(result.expected), '- Observed · ' + md(result.observed),
      '- Evidence · ' + md(result.evidence),
      '- Check · ' + md(result.check) + ' · ' + result.outcome.replaceAll('_', ' '),
      '- Next action · ' + md(result.action));
    const {missing} = measuredEffects(entry, result);
    if (missing.length) lines.push('- Spec lines without direct evidence · ' + missing.join(', '));
    for (const proof of result.proofs || []) {
      const receipt = receipts.get(proof.execution);
      const measured = receipt.cases.find(item => item.test === proof.test);
      lines.push('', '### Observed effect at spec line ' + proof.effectLine, '',
        '- Given · ' + md(proof.given), '- When · ' + md(proof.when),
        '- Required effect · ' + md(proof.then), '- Actual effect · ' + md(proof.actual),
        '- The assertion would fail if · ' + md(proof.wouldFailIf),
        '- Captured result · ' + measured.outcome + ' · ' + receipt.runner + ' · ' + md(receipt.started),
        '- Test · ' + md(proof.test) + ' · ' + md(receipt.target) + ':' + proof.assertion,
        '- [Execution](../evidence/' + proof.execution + '.json)' +
          (proof.repeat ? ' · [Repeated failure](../evidence/' + proof.repeat + '.json)' : ' · Passed'));
    }
  }
  lines.push('', '## Additional findings', '');
  if (!doc.findings.length) lines.push('No additional findings reported.');
  for (const [index, finding] of doc.findings.entries())
    lines.push('### ' + batch.id + '-F' + (index + 1) + ' · ' + finding.risk, '',
      'Description · ' + prose(finding.description), '', 'Evidence · ' + prose(finding.evidence), '',
      'Next action · ' + prose(finding.action), '');
  return lines.join('\n') + '\n';
}

export function consolidate(plan, saved, receipts = new Map()) {
  const nextBatch = plan.batches.find(batch => !saved.has(batch.id))?.id || null;
  const counts = Object.fromEntries(Object.keys(labels).map(key => [key, 0]));
  const schedule = ['# Audit plan', '', ...context(plan), '',
    'Batches are grouped by capability and estimated priority. The final review checks for conflicts across capabilities.', '',
    '| Batch | Source | Entries | Status |', '|---|---|---:|---|'];
  const coverage = ['# Coverage', '', metadata(plan), '',
    'Each requirement and scenario has a separate row. Manual entries identify gaps in the source inventory.', '',
    'Reviewed means a conclusion was recorded; verified means the required effects have direct passing evidence. Use the batch report to understand each conclusion.', '',
    '| ID | Spec | Requirement | Scenario or issue | Type | Status | Implementation | Check | Batch |',
    '|---|---|---|---|---|---|---|---|---|'];
  const actions = [], failures = new Map();
  let reviewedScenarios = 0, reviewedRequirements = 0, manualEntries = 0, reviewedManual = 0;
  let totalEffectLines = 0, checkedEffectLines = 0;
  let behaviorCheckedEntries = 0, tracedEntries = 0, confirmedDriftEntries = 0, unresolvedEntries = 0, totalEntries = 0;
  const pendingDocuments = new Set(), documents = new Set();
  const verifiedRules = new Map(), conflicts = new Set();
  for (const batch of plan.batches) {
    const doc = saved.get(batch.id);
    const ref = doc ? link(batch) : batch.id;
    const capability = md(batch.capability);
    if (batch.path) {
      documents.add(batch.path);
      if (!doc) pendingDocuments.add(batch.path);
    }
    schedule.push(row(ref, batch.path ? md(batch.path) : capability, batch.entries.length, doc ? 'Saved' : batch.id === nextBatch ? 'Next' : 'Pending'));
    for (const [entry, result] of entries(batch, doc)) {
      totalEntries++;
      const {required, missing} = measuredEffects(entry, result);
      totalEffectLines += required.length;
      checkedEffectLines += required.length - missing.length;
      coverage.push(row(entry.id, sourceLocation(batch, entry), md(entry.requirement), md(entry.scenario),
        entry.type + (entry.manual ? ' (manual)' : ''), result ? labels[result.status] : 'Pending',
        references(result?.codeRefs), references(result?.checkRefs), ref));
      if (entry.type === 'document') manualEntries++;
      if (!result) continue;
      if (entry.type === 'scenario') {
        reviewedScenarios++;
        counts[result.status]++;
      } else if (entry.type === 'requirement') reviewedRequirements++;
      else reviewedManual++;
      const key = batch.path + ':' + entry.requirementLine;
      if (entry.type === 'requirement' && result.status === 'verified') verifiedRules.set(key, entry.id);
      if (entry.type === 'scenario' && result.status === 'confirmed_drift' && verifiedRules.has(key))
        conflicts.add('Conflicting verdicts. Recheck verified requirement ' + verifiedRules.get(key) +
          ' against failing scenario ' + entry.id + ' in ' + batch.path);
      if (result.codeRefs?.length) tracedEntries++;
      if (result.proofs?.length) behaviorCheckedEntries++;
      if (result.status === 'confirmed_drift') confirmedDriftEntries++;
      else if (result.status !== 'verified') unresolvedEntries++;
      if (result.status !== 'verified') {
        // The parent and its scenario may cite the same reproduced counterexample.
        const checks = (result.proofs || []).filter(proof => proof.repeat).map(proof =>
          JSON.stringify([receipts.get(proof.execution).target, proof.test, proof.assertion])).sort();
        const cause = JSON.stringify([key, checks]);
        const existing = checks.length && failures.get(cause);
        if (existing) {
          if (result.risk < existing[0]) existing[0] = result.risk;
          existing[1] += ', ' + entry.id;
          if (!existing[4].includes(md(result.action))) existing[4] += ' · ' + md(result.action);
          if (!existing[5].includes(ref)) existing[5] += ', ' + ref;
        } else {
          const action = [result.risk, entry.id, capability, labels[result.status], md(result.action), ref];
          actions.push(action);
          if (checks.length) failures.set(cause, action);
        }
      }
    }
    for (const [i, finding] of (doc?.findings || []).entries())
      actions.push([finding.risk, batch.id + '-F' + (i + 1), capability, md(finding.description), md(finding.action), ref]);
  }
  actions.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
  const remediation = ['# Recommended actions', '', metadata(plan), '',
    'The reviewer estimates risk. Each proposed action still requires a decision or implementation.', '',
    'Actions can address confirmed defects, missing evidence or unclear rules. Risk describes potential impact, not certainty that a defect exists.', '',
    'A requirement and scenario with the same failing assertions share one row. Follow each report for context.', '',
    '| Risk | ID | Capability | Reason | Action | Report |', '|---|---|---|---|---|---|',
    ...actions.map(action => row(...action))];
  if (!actions.length) remediation.push('', 'No actions recorded in completed batches.');
  for (const [title, changes] of [['Active changes', plan.activeChanges], ['Archived changes', plan.archivedChanges]]) {
    schedule.push('', '## ' + title, '', ...changes.map(change => '- ' + md(change)));
    if (!changes.length) schedule.push('None.');
  }
  const warnings = [...plan.warnings, ...conflicts];
  const status = {
    skillVersion:plan.skillVersion,
    totalDocuments: documents.size, reviewedDocuments: documents.size - pendingDocuments.size,
    totalRequirements: plan.requirements, reviewedRequirements, manualEntries, reviewedManual,
    totalEntries, tracedEntries, totalEffectLines, checkedEffectLines, behaviorCheckedEntries, testExecutions:receipts.size, confirmedDriftEntries, unresolvedEntries,
    partialCoverage: Boolean(nextBatch || warnings.length || unresolvedEntries || tracedEntries < totalEntries || checkedEffectLines < totalEffectLines),
    id: plan.id, runToken: plan.runToken, branch:plan.gitProtection?.branch || null, commit:plan.gitProtection?.head || null,
    nextBatch, savedBatches: saved.size, totalBatches: plan.batches.length,
    totalScenarios: plan.scenarios, reviewedScenarios, counts, warningCount: warnings.length,
    actionCount: actions.length, criticalCount: actions.filter(action => action[0] === 'P0').length
  };
  const title = nextBatch ? 'In progress' : status.partialCoverage ? 'Batches complete with partial coverage' : 'Batches complete';
  const summary = ['# Historical audit · ' + md(plan.id), '',
    '**' + title + '** · ' + saved.size + ' of ' + plan.batches.length + ' batches, including the final review.',
    '', 'This audit compares agreed product behavior with the reviewed implementation and test evidence. Completing the review does not prove that every behavior works; read the evidence gaps and proposed actions below.',
    '', ...context(plan), '', '[Plan](plan.md) · [Coverage](coverage.md) · [Actions](remediation.md)',
    '', '## Scenario coverage', '',
    'Capabilities · ' + plan.capabilities + ' | Requirements · ' + plan.requirements +
    ' | Scenarios classified · ' + reviewedScenarios + ' of ' + plan.scenarios +
    ' | Manual entries classified · ' + reviewedManual + ' of ' + manualEntries, '',
    'Documents classified · ' + status.reviewedDocuments + ' of ' + status.totalDocuments +
    (' | Requirements classified · ' + reviewedRequirements + ' of ' + plan.requirements), '',
    'Entries with code references · ' + tracedEntries + ' of ' + totalEntries +
    ' | Confirmed drift entries · ' + confirmedDriftEntries + ' | Unresolved entries · ' + unresolvedEntries, '',
    'Entries backed by direct test results · ' + behaviorCheckedEntries + ' of ' + totalEntries +
    ' | Test runs captured · ' + receipts.size, '',
    ...['Spec effect lines with direct evidence · ' + checkedEffectLines + ' of ' + totalEffectLines,
      'One line may contain several obligations. Check the batch report for untested effects.', ''],
    'A single defect can affect a requirement and multiple scenarios. Counts below cover scenarios only.', '',
    '| Status | Scenarios |', '|---|---:|', ...Object.entries(counts).map(([key, n]) => row(labels[key], n)),
    row('Pending', plan.scenarios - reviewedScenarios), '',
    'Classification alone does not demonstrate compliance. Results apply only to the cited checks and environment.',
    '', '## Priorities', '', 'Recorded actions · ' + actions.length + ' | P0 risks · ' + status.criticalCount,
    ...actions.slice(0, 5).map(a => '- **' + a[0] + '** · ' + a[1] + ' · ' + a[4] + ' · ' + a[5]),
    '', '## Scope and issues', '', ...warnings.map(warning => '- ' + md(warning))];
  if (!warnings.length) summary.push('No automatic inventory warnings. Check the limitations in each batch report.');
  if (nextBatch) summary.push('', 'Next batch · ' + nextBatch);
  else {
    const final = saved.get('final-review');
    summary.push('', '## [Final review](batches/final-review.md)', '', prose(final.review), '', prose(final.reverseReview));
  }
  return {status, reports: {'summary.md': summary, 'plan.md': schedule, 'coverage.md': coverage, 'remediation.md': remediation}};
}
