import { translator } from './localization.mjs';
import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {validateInsights,insightStats,executiveSection,reasons} from './insights.mjs';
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
    checkKeys(result, ['id', 'status', 'risk', 'outcome', ...fields, ...refs, 'reasonCode','obligations','impact']);
    if(result.impact!==undefined)requireText(result,['impact']);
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
  if(plan.executionMode==='static'&&doc.results.some(r=>['verified','confirmed_drift'].includes(r.status)||r.proofs?.length))throw Error('Static-only audits cannot accept execution proofs or conclusive behavior verdicts.');
  validateInsights(plan,batch,doc);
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
const link = (batch,t) => '[' + t('Batch') + ' ' + batch.id + '](batches/' + batch.id + '.md)';
const metadata = plan => { const t=translator(plan); return t('Skill v') + plan.skillVersion + ' · OpenSpec ' + plan.version + ' · ' + plan.createdAt + t(' · Run ') + plan.runToken; };
const revision = (source,t) => (source.head || t('no commit')) + t(' · Fingerprint ') + source.fingerprint.slice(0, 16);
const context = plan => { const t=translator(plan); return [metadata(plan), ...(plan.scope && plan.scope.type!=='historical'?['',t(plan.scope.type==='change'?'Change · ':'Spec · ')+md(plan.scope.path)]:[]), '', t('Code · ') + revision(plan.baseline.code,t),
  ...(plan.gitProtection ? ['', t('Branch · ') + md(plan.gitProtection.branch)] : []),
  ...(plan.baseline.specs ? ['', t('Specs · ') + revision(plan.baseline.specs,t)] : [])]; };

function entries(batch, doc) {
  const results = new Map(doc?.results.map(result => [result.id, result]));
  return batch.entries.map(entry => [entry, results.get(entry.id)]);
}

function references(refs,t) {
  return refs?.length ? refs.map(ref => md(ref.path + ':' + ref.line + ' (' + ref.symbol + ')')).join(', ') : t('None cited');
}
function sourceLocation(batch, entry) {
  return md(batch.path + (entry.line ? ':' + entry.line : ''));
}

function measuredEffects(entry, result) {
  const required = entry.effectLines || [];
  const checked = new Set(result?.proofs?.map(proof => proof.effectLine));
  return {required, missing:required.filter(line => !checked.has(line))};
}

function testSignal(entry,t) {
  const linkage=entry.testLinkage;
  if(entry.type!=='scenario')return t('Not applicable');
  if(!linkage)return t('Signal unavailable in this run');
  if(!linkage.executable)return t('Not classified as executable');
  if(linkage.state==='no_candidate')return t('No apparent test link found');
  if(linkage.state==='incomplete')return t('Test source search incomplete');
  const label=linkage.state==='ambiguous'?t('Multiple possible test-title matches'):t('Possible test-title match');
  const candidates=(linkage.candidates||[]).map(item=>item.path+':'+item.line+' ('+item.name+')');
  return label+(candidates.length?' · '+candidates.join('; '):'')+
    (linkage.totalCandidates>candidates.length?' · +'+(linkage.totalCandidates-candidates.length)+' '+t('more candidates'):'');
}

export function renderBatch(plan, batch, doc, receipts = new Map()) {
  const t=translator(plan);
  const lines = ['# ' + batch.id + ' · ' + md(batch.capability), '', ...context(plan), '',
    t('[Summary](../summary.md) · [Coverage](../coverage.md)'), '', t('## Review scope and limitations'), '',
    prose(doc.review), '', t('## Reverse review'), '', prose(doc.reverseReview)];
  if (batch.path) lines.push('', t('Document · ') + md(batch.path));
  for (const [entry, result] of entries(batch, doc)) {
    lines.push('', '## ' + entry.id + ' · ' + md(entry.scenario), '',
      '**' + t(labels[result.status]) + '**' + (result.risk !== '-' ? ' · ' + result.risk : ''), '',
      t('Requirement · ') + md(entry.requirement), '',
      ...[
        t('- Spec · ') + sourceLocation(batch, entry) + (entry.manual ? t(' · Check applicability manually') : ''),
        t('- Implementation · ') + references(result.codeRefs,t),
        t('- Check locations · ') + references(result.checkRefs,t),
        ...(plan.testTraceability&&entry.type==='scenario'?[t('Test-title signal · ') + md(testSignal(entry,t))]:[])
      ],
      t('- Expected · ') + md(result.expected), t('- Observed · ') + md(result.observed),
      t('- Evidence · ') + md(result.evidence),
      t('- Check · ') + md(result.check) + ' · ' + t({pass:'Passed',fail:'Failed',not_run:'Not run',inconclusive:'Inconclusive'}[result.outcome]),
      t('- Next action · ') + md(result.action));
    if(result.impact)lines.push(t('Supported impact')+' · '+md(result.impact));
    if(result.reasonCode)lines.push(t('Unresolved reason')+' · '+t(reasons[result.reasonCode]||'Not assessed'));
    const {missing} = measuredEffects(entry, result);
    if (missing.length) lines.push(t('- Spec lines without direct evidence · ') + missing.join(', '));
    for (const proof of result.proofs || []) {
      const receipt = receipts.get(proof.execution);
      const measured = receipt.cases.find(item => item.test === proof.test);
      lines.push('', t('### Observed effect at spec line ') + proof.effectLine, '',
        t('- Given · ') + md(proof.given), t('- When · ') + md(proof.when),
        t('- Required effect · ') + md(proof.then), t('- Actual effect · ') + md(proof.actual),
        t('- The assertion would fail if · ') + md(proof.wouldFailIf),
        t('- Captured result · ') + t({pass:'Passed',fail:'Failed',not_run:'Not run',inconclusive:'Inconclusive'}[measured.outcome]) + ' · ' + receipt.runner + ' · ' + md(receipt.started),
        t('- Test · ') + md(proof.test) + ' · ' + md(receipt.target) + ':' + proof.assertion,
        '- [' + t('Execution') + '](../evidence/' + proof.execution + '.json)' +
          (proof.repeat ? ' · [' + t('Repeated failure') + '](../evidence/' + proof.repeat + '.json)' : t(' · Passed')));
      if(proof.mutation)lines.push('- [' + t('Mutation detected') + '](../mutations/' + proof.mutation + '.json)');
    }
  }
  lines.push('', t('## Additional findings'), '');
  if (!doc.findings.length) lines.push(t('No additional findings reported.'));
  for (const [index, finding] of doc.findings.entries())
    lines.push('### ' + batch.id + '-F' + (index + 1) + ' · ' + finding.risk, '',
      t('Description · ') + prose(finding.description), '', t('Evidence · ') + prose(finding.evidence), '',
      t('Next action · ') + prose(finding.action), '');
  return lines.join('\n') + '\n';
}

export function consolidate(plan, saved, receipts = new Map(), mappings=[]) {
  const t=translator(plan);
  const nextBatch = plan.batches.find(batch => !saved.has(batch.id))?.id || null;
  const counts = Object.fromEntries(Object.keys(labels).map(key => [key, 0]));
  const schedule = [t('# Audit plan'), '', ...context(plan), '',
    t('Batches are grouped by capability and estimated priority. The final review checks for conflicts across capabilities.'), '',
    t('| Batch | Source | Entries | Status |'), '|---|---|---:|---|'];
  const coverage = [t('# Coverage'), '', metadata(plan), '',
    t('Each requirement and scenario has a separate row. Manual entries identify gaps in the source inventory.'), '',
    t('Reviewed means a conclusion was recorded; verified means the required effects have direct passing evidence. Use the batch report to understand each conclusion.'), '',
    ...(plan.testTraceability?[
      t('A possible test-title match is only a lead. No match does not prove that no test exists.'), '',
      t('| ID | Spec | Requirement | Scenario or issue | Type | Status | Implementation | Check | Test signal | Batch |'),
      '|---|---|---|---|---|---|---|---|---|---|'
    ]:[t('| ID | Spec | Requirement | Scenario or issue | Type | Status | Implementation | Check | Batch |'),'|---|---|---|---|---|---|---|---|---|'])];
  const actions = [], failures = new Map();
  const testSignals=plan.batches.flatMap(batch=>batch.entries).filter(entry=>entry.type==='scenario'&&entry.testLinkage?.executable);
  const noTestTitleMatch=testSignals.filter(entry=>entry.testLinkage.state==='no_candidate').length;
  const ambiguousTestTitleMatch=testSignals.filter(entry=>entry.testLinkage.state==='ambiguous').length;
  const incompleteTestSearch=testSignals.filter(entry=>entry.testLinkage.state==='incomplete').length;
  const possibleTestTitleMatches=testSignals.filter(entry=>entry.testLinkage.state==='candidate').length;
  const savedResults=new Map([...saved.values()].flatMap(doc=>(doc.results||[]).map(result=>[result.id,result])));
  const unresolvedTestTitleLinks=testSignals.filter(entry=>['no_candidate','ambiguous','incomplete'].includes(entry.testLinkage.state)&&
    !savedResults.get(entry.id)?.proofs?.length).length;
  let reviewedScenarios = 0, reviewedRequirements = 0, manualEntries = 0, reviewedManual = 0;
  let totalEffectLines = 0, checkedEffectLines = 0;
  let behaviorCheckedEntries = 0, tracedEntries = 0, confirmedDriftEntries = 0, unresolvedEntries = 0, totalEntries = 0;
  const pendingDocuments = new Set(), documents = new Set();
  const verifiedRules = new Map(), conflicts = new Set();
  for (const batch of plan.batches) {
    const doc = saved.get(batch.id);
    const ref = doc ? link(batch,t) : batch.id;
    const capability = md(batch.capability);
    if (batch.path) {
      documents.add(batch.path);
      if (!doc) pendingDocuments.add(batch.path);
    }
    schedule.push(row(ref, batch.path ? md(batch.path) : capability, batch.entries.length, doc ? t('Saved') : batch.id === nextBatch ? t('Next') : t('Pending')));
    for (const [entry, result] of entries(batch, doc)) {
      totalEntries++;
      const {required, missing} = measuredEffects(entry, result);
      totalEffectLines += required.length;
      checkedEffectLines += required.length - missing.length;
      coverage.push(row(entry.id, sourceLocation(batch, entry), md(entry.requirement), md(entry.scenario),
        t(entry.type) + (entry.manual ? t(' (manual)') : ''), result ? t(labels[result.status]) : t('Pending'),
        references(result?.codeRefs,t), references(result?.checkRefs,t),
        ...(plan.testTraceability?[md(testSignal(entry,t))]:[]),ref));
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
        conflicts.add(t('Conflicting verdicts. Recheck verified requirement ') + verifiedRules.get(key) +
          t(' against failing scenario ') + entry.id + t(' in ') + batch.path);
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
          const action = [result.risk, entry.id, capability, t(labels[result.status]), md(result.action), ref];
          actions.push(action);
          if (checks.length) failures.set(cause, action);
        }
      }
    }
    for (const [i, finding] of (doc?.findings || []).entries())
      actions.push([finding.risk, batch.id + '-F' + (i + 1), capability, md(finding.description), md(finding.action), ref]);
  }
  actions.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
  const remediation = [t('# Recommended actions'), '', metadata(plan), '',
    t('The reviewer estimates risk. Each proposed action still requires a decision or implementation.'), '',
    t('Actions can address confirmed defects, missing evidence or unclear rules. Risk describes potential impact, not certainty that a defect exists.'), '',
    t('A requirement and scenario with the same failing assertions share one row. Follow each report for context.'), '',
    t('| Risk | ID | Capability | Reason | Action | Report |'), '|---|---|---|---|---|---|',
    ...actions.map(action => row(...action))];
  if (!actions.length) remediation.push('', t('No actions recorded in completed batches.'));
  for (const [title, changes] of [[t('Active changes'), plan.activeChanges], [t('Archived changes'), plan.archivedChanges]]) {
    schedule.push('', '## ' + title, '', ...changes.map(change => '- ' + md(change)));
    if (!changes.length) schedule.push(t('None.'));
  }
  const warnings = [...plan.warnings, ...conflicts];
  const insights=plan.featureSchema?insightStats(plan,saved,mappings):{};
  const status = {
    ...insights,executionMode:plan.executionMode||'observed',
    executableLookingScenarios:testSignals.length,possibleTestTitleMatches,noTestTitleMatch,ambiguousTestTitleMatch,incompleteTestSearch,
    skillVersion:plan.skillVersion, scope:plan.scope || {type:'historical'}, outputLanguage:plan.outputLanguage || 'en',
    totalDocuments: documents.size, reviewedDocuments: documents.size - pendingDocuments.size,
    totalRequirements: plan.requirements, reviewedRequirements, manualEntries, reviewedManual,
    totalEntries, tracedEntries, totalEffectLines, checkedEffectLines, behaviorCheckedEntries, testExecutions:receipts.size, confirmedDriftEntries, unresolvedEntries,
    partialCoverage: Boolean((plan.featureSchema&&(insights.unmappedEntries||insights.declaredObligations>insights.evidencedObligations||insights.unreviewedSurfaces||insights.unspecifiedSurfaces||insights.uncertainSurfaces||plan.surfaceInventory?.limitations.length))||unresolvedTestTitleLinks||nextBatch || warnings.length || unresolvedEntries || tracedEntries < totalEntries || checkedEffectLines < totalEffectLines),
    id: plan.id, runToken: plan.runToken, branch:plan.gitProtection?.branch || null, commit:plan.gitProtection?.head || null,
    nextBatch, savedBatches: saved.size, totalBatches: plan.batches.length,
    totalScenarios: plan.scenarios, reviewedScenarios, counts, warningCount: warnings.length,
    actionCount: actions.length, criticalCount: actions.filter(action => action[0] === 'P0').length
  };
  const title = nextBatch ? t('In progress') : status.partialCoverage ? t('Batches complete with partial coverage') : t('Batches complete');
  const summary = [t(plan.scope?.type==='change'?'# Change audit · ':plan.scope?.type==='spec'?'# Spec audit · ':'# Historical audit · ') + (plan.scope && plan.scope.type!=='historical'?md(plan.scope.name)+' · ':'') + md(plan.id), '',
    '**' + title + '** · ' + saved.size + t(' of ') + plan.batches.length + t(' batches, including the final review.'),
    '', t(plan.scope?.type==='change'?'This review compares the selected change intent with the implementation and available evidence. A proposal or delta is not automatically an approved current specification or an applied product change. Read the recorded decisions, evidence gaps and proposed actions.':'This audit compares agreed product behavior with the reviewed implementation and test evidence. Completing the review does not prove that every behavior works; read the evidence gaps and proposed actions below.'),
    '', ...context(plan), '', t('[Plan](plan.md) · [Coverage](coverage.md) · [Actions](remediation.md)'),
    '', t('## Scenario coverage'), '',
    t('Capabilities · ') + plan.capabilities + t(' | Requirements · ') + plan.requirements +
    t(' | Scenarios classified · ') + reviewedScenarios + t(' of ') + plan.scenarios +
    t(' | Manual entries classified · ') + reviewedManual + t(' of ') + manualEntries, '',
    t('Documents classified · ') + status.reviewedDocuments + t(' of ') + status.totalDocuments +
    (t(' | Requirements classified · ') + reviewedRequirements + t(' of ') + plan.requirements), '',
    t('Entries with code references · ') + tracedEntries + t(' of ') + totalEntries +
    t(' | Confirmed drift entries · ') + confirmedDriftEntries + t(' | Unresolved entries · ') + unresolvedEntries, '',
    t('Entries backed by direct test results · ') + behaviorCheckedEntries + t(' of ') + totalEntries +
    t(' | Test runs captured · ') + receipts.size, '',
    ...(plan.testTraceability?[
      t('## Scenario-to-test signal'), '',
      t('Executable-looking scenarios · ') + testSignals.length + t(' | Possible test-title matches · ') + possibleTestTitleMatches +
      t(' | No apparent test link · ') + noTestTitleMatch + t(' | Ambiguous matches · ') + ambiguousTestTitleMatch +
      t(' | Search incomplete · ') + incompleteTestSearch, '',
      t('A possible match is a lead, not proof that the test checks the required behavior. No match is a coverage question, not confirmed drift.'),
      t('The reviewer may resolve a missing title link by identifying and checking a differently named test.'),
      ...(plan.testTraceability.limitations?.length?['',t('Test source search limitations · ')+plan.testTraceability.limitations.map(md).join(', ')]:[]), ''
    ]:[]),
    ...[t('Spec effect lines with direct evidence · ') + checkedEffectLines + t(' of ') + totalEffectLines,
      t('One line may contain several obligations. Check the batch report for untested effects.'), ''],
    t('A single defect can affect a requirement and multiple scenarios. Counts below cover scenarios only.'), '',
    t('| Status | Scenarios |'), '|---|---:|', ...Object.entries(counts).map(([key, n]) => row(t(labels[key]), n)),
    row(t('Pending'), plan.scenarios - reviewedScenarios), '',
    t('Classification alone does not demonstrate compliance. Results apply only to the cited checks and environment.'),
    '', t('## Priorities'), '', t('Recorded actions · ') + actions.length + t(' | P0 risks · ') + status.criticalCount,
    ...actions.slice(0, 5).map(a => '- **' + a[0] + '** · ' + a[1] + ' · ' + a[4] + ' · ' + a[5]),
    '', t('## Scope and issues'), '', ...warnings.map(warning => '- ' + md(warning))];
  if(plan.featureSchema){summary.push('',t('Declared obligations')+' · '+insights.declaredObligations+' | '+t('Obligations with direct evidence')+' · '+insights.evidencedObligations,'',t('Obligation counts are per reviewed entry; a requirement and its scenarios can describe the same business effect.'),'',t('Public behavior reviewed')+' · '+insights.reviewedSurfaces+' / '+insights.surfaceCandidates,'','['+t('Business obligations')+'](obligations.md) · ['+t('Public behavior inventory')+'](public-behavior.md) · ['+t('Decisions and follow-up')+'](decisions.md)',...executiveSection(plan,saved));}
  if (!warnings.length) summary.push(t('No automatic inventory warnings. Check the limitations in each batch report.'));
  if (nextBatch) summary.push('', t('Next batch · ') + nextBatch);
  else {
    const final = saved.get('final-review');
    summary.push('', t('## [Final review](batches/final-review.md)'), '', prose(final.review), '', prose(final.reverseReview));
  }
  return {status, reports: {'summary.md': summary, ...(plan.scope && plan.scope.type!=='historical'?{'report.md':summary}:{}), 'plan.md': schedule, 'coverage.md': coverage, 'remediation.md': remediation}};
}
