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
export function validate(plan, batch, doc) {
  checkKeys(doc, ['runToken', 'batchId', 'review', 'reverseReview', 'results', 'findings']);
  if (doc.runToken !== plan.runToken || doc.batchId !== batch.id)
    throw Error('The run token or batch ID does not match the pending batch.');
  requireText(doc, ['review', 'reverseReview']);
  if (!Array.isArray(doc.results) || !Array.isArray(doc.findings))
    throw Error('Both results and findings must be arrays.');

  const missing = new Map(batch.entries.map(entry => [entry.id, entry]));
  const fields = ['expected', 'observed', 'evidence', 'check', 'action'];
  for (const result of doc.results) {
    checkKeys(result, ['id', 'status', 'risk', 'outcome', ...fields]);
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
    if (entry.type === 'document' && ['verified', 'confirmed_drift'].includes(status))
      throw Error('A document with no readable requirements needs manual review.');
  }
  if (missing.size) throw Error('Missing results for ' + [...missing.keys()].join(', '));
  for (const finding of doc.findings) {
    checkKeys(finding, ['risk', 'description', 'evidence', 'action']);
    requireText(finding, ['description', 'evidence', 'action']);
    if (!risks.includes(finding.risk)) throw Error('Each finding needs a risk rating from P0 to P3.');
  }
}

function md(value) {
  return String(value).replace(/[\r\n\t]+/g, ' ').replace(/&/g, '&amp;')
    .replace(/[<>|`\\*_[\]#!]/g, c => '&#' + c.charCodeAt(0) + ';');
}
const row = (...cells) => '| ' + cells.join(' | ') + ' |';
const link = batch => '[Batch ' + batch.id + '](batches/' + batch.id + '.md)';
const metadata = plan => 'OpenSpec ' + plan.version + ' · ' + plan.createdAt + ' · Run ' + plan.runToken;
const revision = source => (source.head || 'no commit') + ' · Fingerprint ' + source.fingerprint.slice(0, 16);
const context = plan => [metadata(plan), '', 'Code · ' + revision(plan.baseline.code),
  ...(plan.baseline.specs ? ['', 'Specs · ' + revision(plan.baseline.specs)] : [])];

function entries(batch, doc) {
  const results = new Map(doc?.results.map(result => [result.id, result]));
  return batch.entries.map(entry => [entry, results.get(entry.id)]);
}

export function renderBatch(plan, batch, doc) {
  const lines = ['# ' + batch.id + ' · ' + md(batch.capability), '', ...context(plan), '',
    '[Summary](../summary.md) · [Coverage](../coverage.md)', '', '## Review scope and limitations', '',
    md(doc.review), '', '## Reverse review', '', md(doc.reverseReview)];
  if (batch.path) lines.push('', 'Document · ' + md(batch.path));
  for (const [entry, result] of entries(batch, doc)) {
    lines.push('', '## ' + entry.id + ' · ' + md(entry.scenario), '',
      '**' + labels[result.status] + '**' + (result.risk !== '-' ? ' · ' + result.risk : ''), '',
      'Requirement · ' + md(entry.requirement), '',
      '- Expected · ' + md(result.expected), '- Observed · ' + md(result.observed),
      '- Evidence · ' + md(result.evidence),
      '- Check · ' + md(result.check) + ' · ' + result.outcome.replaceAll('_', ' '),
      '- Next action · ' + md(result.action));
  }
  lines.push('', '## Additional findings', '');
  if (!doc.findings.length) lines.push('No additional findings reported.');
  for (const finding of doc.findings)
    lines.push('- **' + finding.risk + '** · ' + md(finding.description) + ' · ' + md(finding.evidence) + ' · ' + md(finding.action));
  return lines.join('\n') + '\n';
}

export function consolidate(plan, saved) {
  const nextBatch = plan.batches.find(batch => !saved.has(batch.id))?.id || null;
  const counts = Object.fromEntries(Object.keys(labels).map(key => [key, 0]));
  const schedule = ['# Audit plan', '', ...context(plan), '',
    'Batches are grouped by capability and estimated priority. The final review checks for conflicts across capabilities.', '',
    '| Batch | Capability | Entries | Status |', '|---|---|---:|---|'];
  const coverage = ['# Coverage', '', metadata(plan), '',
    'Document entries and requirements without scenarios are counted separately.', '',
    '| ID | Capability | Requirement | Scenario or issue | Type | Status | Batch |', '|---|---|---|---|---|---|---|'];
  const actions = [];
  let reviewedScenarios = 0, extras = 0, extrasReviewed = 0;
  for (const batch of plan.batches) {
    const doc = saved.get(batch.id);
    const ref = doc ? link(batch) : batch.id;
    const capability = md(batch.capability);
    schedule.push(row(ref, capability, batch.entries.length, doc ? 'Saved' : batch.id === nextBatch ? 'Next' : 'Pending'));
    for (const [entry, result] of entries(batch, doc)) {
      coverage.push(row(entry.id, capability, md(entry.requirement), md(entry.scenario), entry.type,
        result ? labels[result.status] : 'Pending', ref));
      if (entry.type !== 'scenario') extras++;
      if (!result) continue;
      if (entry.type === 'scenario') {
        reviewedScenarios++;
        counts[result.status]++;
      } else extrasReviewed++;
      if (result.status !== 'verified')
        actions.push([result.risk, entry.id, capability, labels[result.status], md(result.action), ref]);
    }
    for (const [i, finding] of (doc?.findings || []).entries())
      actions.push([finding.risk, batch.id + '-F' + (i + 1), capability, md(finding.description), md(finding.action), ref]);
  }
  actions.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
  const remediation = ['# Recommended actions', '', metadata(plan), '',
    'The reviewer estimates risk. Each proposed action still requires a decision or implementation.', '',
    '| Risk | ID | Capability | Reason | Action | Report |', '|---|---|---|---|---|---|',
    ...actions.map(action => row(...action))];
  if (!actions.length) remediation.push('', 'No actions recorded in completed batches.');
  for (const [title, changes] of [['Active changes', plan.activeChanges], ['Archived changes', plan.archivedChanges]]) {
    schedule.push('', '## ' + title, '', ...changes.map(change => '- ' + md(change)));
    if (!changes.length) schedule.push('None.');
  }
  const status = {
    id: plan.id, runToken: plan.runToken, nextBatch, savedBatches: saved.size, totalBatches: plan.batches.length,
    totalScenarios: plan.scenarios, reviewedScenarios, counts, warningCount: plan.warnings.length,
    actionCount: actions.length, criticalCount: actions.filter(action => action[0] === 'P0').length
  };
  const title = nextBatch ? 'In progress' : plan.warnings.length ? 'Batches complete with scope warnings' : 'Batches complete';
  const summary = ['# Historical audit · ' + md(plan.id), '',
    '**' + title + '** · ' + saved.size + ' of ' + plan.batches.length + ' batches, including the final review.',
    '', ...context(plan), '', '[Plan](plan.md) · [Coverage](coverage.md) · [Actions](remediation.md)',
    '', '## Scenario coverage', '',
    'Capabilities · ' + plan.capabilities + ' | Requirements · ' + plan.requirements +
    ' | Scenarios classified · ' + reviewedScenarios + ' of ' + plan.scenarios +
    ' | Additional entries reviewed · ' + extrasReviewed + ' of ' + extras, '',
    '| Status | Scenarios |', '|---|---:|', ...Object.entries(counts).map(([key, n]) => row(labels[key], n)),
    row('Pending', plan.scenarios - reviewedScenarios), '',
    'Classification alone does not demonstrate compliance. Results apply only to the cited checks and environment.',
    '', '## Priorities', '', 'Recorded actions · ' + actions.length + ' | P0 risks · ' + status.criticalCount,
    ...actions.slice(0, 5).map(a => '- **' + a[0] + '** · ' + a[1] + ' · ' + a[4] + ' · ' + a[5]),
    '', '## Scope and issues', '', ...plan.warnings.map(warning => '- ' + md(warning))];
  if (!plan.warnings.length) summary.push('No automatic inventory warnings. Check the limitations in each batch report.');
  if (nextBatch) summary.push('', 'Next batch · ' + nextBatch);
  else {
    const final = saved.get('final-review');
    summary.push('', '## [Final review](batches/final-review.md)', '', md(final.review), '', md(final.reverseReview));
  }
  return {status, reports: {'summary.md': summary, 'plan.md': schedule, 'coverage.md': coverage, 'remediation.md': remediation}};
}
