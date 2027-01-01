// Mutations run only in independent copies. Their failures are never product-drift evidence.
import { createHash, randomUUID } from 'node:crypto';
import { chmodSync, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { translator } from './localization.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const text = value => typeof value === 'string' && value.trim() && value.length <= 512 && !/[\x00-\x1f]/.test(value);
const uuid = value => typeof value === 'string' && /^[a-f0-9-]{36}$/.test(value);
const md = value => String(value).replace(/[&<>|`\\*_[\]()]/g, character => '&#' + character.charCodeAt(0) + ';');
export function requiresMutation(plan) {
  if (plan.mutationSchema === 1) return true;
  if (!/^\d+\.\d+\.\d+$/.test(plan.skillVersion || '')) return false;
  const [major, minor, patch] = plan.skillVersion.split('.').map(Number);
  return major > 1 || major === 1 && (minor > 6 || minor === 6 && patch >= 1);
}

function safePath(root, path, allowLeafLink=false) {
  if (!text(path) || /[:\\]/.test(path) || path.split('/').some(part => !part || part === '.' || part === '..' || /[ .]$/.test(part) || /^(?:\.git|\.audit-openspec-runs)$/i.test(part)))
    throw Error('Use a project-relative mutation path without links or protected directories.');
  let file = root;
  const parts = path.split('/');
  for (const [index,part] of parts.entries()) {
    file = join(file, part);
    if (lstatSync(file).isSymbolicLink() && !(allowLeafLink && index === parts.length - 1)) throw Error('Mutation paths cannot traverse symbolic links.');
  }
  return file;
}

const pathKey = path => process.platform === 'win32' ? path.toLowerCase() : path;
const inside = (path, scope) => pathKey(path) === pathKey(scope) || pathKey(path).startsWith(pathKey(scope) + '/');
function copyIndependent(root, destination, path, allowedLinks=[]) {
  const source = safePath(root, path, allowedLinks.length > 0), stat = lstatSync(source), target = join(destination, path);
  if (stat.isSymbolicLink()) {
    // Rebind internal dependency links to the copy. Never follow a link back into the original or outside the selected assets.
    const resolved = realpathSync.native(source), local = relative(root,resolved).split(sep).join('/');
    if (isAbsolute(local) || local.startsWith('../') || !local || !allowedLinks.some(scope => inside(local,scope)))
      throw Error('A support link points outside the selected snapshot files.');
    safePath(root,local);
    mkdirSync(dirname(target),{recursive:true});
    const linked = join(destination,local);
    symlinkSync(process.platform === 'win32' && lstatSync(resolved).isDirectory() ? linked : relative(dirname(target),linked), target,
      lstatSync(resolved).isDirectory() ? (process.platform === 'win32' ? 'junction' : 'dir') : 'file');
  } else if (stat.isDirectory()) {
    mkdirSync(target, {recursive:true});
    for (const child of readdirSync(source)) copyIndependent(root, destination, path + '/' + child, allowedLinks);
  } else {
    if (!stat.isFile()) throw Error('Mutation copies require regular files.');
    mkdirSync(dirname(target), {recursive:true});
    copyFileSync(source, target);
    if (process.platform !== 'win32') chmodSync(target, stat.mode & 0o777);
  }
}

function selected(stage, record) {
  return stage?.runToken === record.runToken && stage.runner === record.runner && stage.project === record.project &&
    stage.target === record.target && stage.sourceHash === record.sourceHash && stage.cases?.find(item => item.test === record.test);
}

export function mutationOutcome(record) {
  const stages = ['before','first','second','after'].map(key => record[key]);
  if (stages.some(stage => !stage) || new Set(stages.map(stage => stage.id)).size !== 4) return 'inconclusive';
  const [before, first, second, after] = stages.map(stage => selected(stage, record));
  const passes = item => item?.outcome === 'pass' && item.assertions.includes(record.assertion);
  const fails = item => item?.outcome === 'fail' && item.failureLine === record.assertion && item.assertions.includes(record.assertion);
  if (!passes(before) || !passes(after) || record.diagnostic) return 'inconclusive';
  if (fails(first) && fails(second)) return 'killed';
  return passes(first) && passes(second) ? 'survived' : 'inconclusive';
}

export function captureMutation(plan, dir, request, options, original, execute) {
  const fields = ['entry','obligation','effectLine','execution','test','assertion','path','line','condition','reason','supportPaths'];
  if (!request || Object.keys(request).some(key => !fields.includes(key)) ||
      !['entry','obligation','execution','test','path','condition','reason'].every(key => text(request[key])) ||
      !/^[A-Za-z0-9][A-Za-z0-9_-]{0,40}$/.test(request.obligation) ||
      !['effectLine','line','assertion'].every(key => Number.isSafeInteger(request[key]) && request[key] > 0) ||
      !Array.isArray(request.supportPaths) || request.supportPaths.length > 20)
    throw Error('Provide a mutation entry, obligation, execution, test, assertion, effectLine, path, line, Boolean condition, reason and supportPaths array.');
  const entry = plan.batches.flatMap(batch => batch.entries).find(item => item.id === request.entry);
  if (!entry || !entry.effectLines?.includes(request.effectLine)) throw Error('Mutation must identify an in-scope entry and effect line.');
  if (!original || original.runToken !== plan.runToken || original.runner !== options.runner || original.project !== options.project || original.target !== options.target ||
      !original.cases.some(item => item.test === request.test && item.outcome === 'pass' && item.assertions.includes(request.assertion)))
    throw Error('Mutation needs the same passing observed test and direct assertion.');
  const files = plan.gitProtection?.files;
  const product = files?.find(file => file.path === request.path);
  if (!product || !/\.(?:[cm]?[jt]sx?|cs)$/i.test(request.path) ||
      /(?:^|\/)(?:__tests__|(?:[^/]+\.)?tests?|specs?|node_modules|obj|bin|\.github|\.agents|\.claude)\/|[.-](?:test|spec)\.|Tests?\.cs$/i.test(request.path) || request.path === options.target || request.path === options.project)
    throw Error('Mutate a tracked production source file, never a test, configuration, dependency or specification.');
  if (/[;{}\r\n]|\/\/|\/\*/.test(request.condition)) throw Error('Select one single-line Boolean expression, not a statement or comment.');
  const content = readFileSync(safePath(plan.project, request.path), 'utf8');
  if (content.includes('\0') || hash(content) !== product.hash) throw Error('Mutation source differs from the recorded baseline.');
  const lines = content.split('\n'), line = lines[request.line - 1];
  if (!line || line.split(request.condition).length !== 2) throw Error('The condition must occur exactly once on its original source line.');
  const replacement = '!(' + request.condition + ')';
  lines[request.line - 1] = line.replace(request.condition, () => replacement);
  const modified = lines.join('\n');
  // Copy approved installed assets independently; internal links are rebound inside the snapshot.
  for (const path of request.supportPaths) {
    safePath(plan.project, path);
    if (files.some(file => inside(file.path,path) || inside(path,file.path)))
      throw Error('Support paths cannot overlap tracked files.');
  }
  if (request.supportPaths.some((path,index) => request.supportPaths.some((other,i) => i !== index && inside(path,other))))
    throw Error('Support paths must be distinct and cannot overlap each other.');
  const record = {id:randomUUID(),runToken:plan.runToken,baseline:plan.gitProtection.head,operator:'negate_condition',
    ...request,runner:options.runner,project:options.project,target:options.target,sourceHash:original.sourceHash,
    originalHash:product.hash,mutantHash:hash(modified),originalLine:line,mutatedLine:lines[request.line - 1],replacement,started:new Date().toISOString()};
  const temporary = realpathSync.native(mkdtempSync(join(tmpdir(), 'audit-mutation-')));
  let activeStage;
  try {
    // Each stage gets a fresh copy: builds/caches and earlier test side effects cannot leak across stages.
    for (const stage of ['before','first','second','after']) {
      activeStage = stage;
      const workspace = join(temporary, stage);
      mkdirSync(workspace);
      for (const file of files) copyIndependent(plan.project, workspace, file.path);
      for (const path of request.supportPaths) copyIndependent(plan.project, workspace, path, [...files.map(file=>file.path),...request.supportPaths]);
      const mutant = stage === 'first' || stage === 'second';
      if (mutant) writeFileSync(join(workspace, request.path), modified);
      const checkSnapshot = () => {
        for (const file of files) {
          const expected = mutant && file.path === request.path ? record.mutantHash : file.hash;
          if (hash(readFileSync(safePath(workspace, file.path))) !== expected) throw Error('A tracked snapshot file changed during mutation execution.');
        }
      };
      checkSnapshot();
      record[stage] = execute({...plan,project:workspace}, dir, options);
      checkSnapshot();
    }
  } catch (error) {
    record.diagnostic = error.reasonCode || 'mutation_inconclusive';
    record.failureStage = activeStage;
    record.detail = error.message.slice(0,512);
  } finally {
    rmSync(temporary, {recursive:true,force:true});
  }
  return {...record,outcome:mutationOutcome(record)};
}

export function checkMutationProof(plan, result, entry, proof, receipt, mutations) {
  if (proof.mutation != null && !uuid(proof.mutation)) throw Error('Use a controller-generated mutation UUID.');
  if (proof.mutation != null && result.status !== 'verified') throw Error('Mutation evidence supports verified originals only, never product drift.');
  if (!requiresMutation(plan) || result.status !== 'verified') return;
  const record = mutations?.get(proof.mutation);
  if (!record || record.runToken !== plan.runToken || record.execution !== proof.execution ||
      record.entry !== entry.id || record.obligation !== proof.obligation || record.effectLine !== proof.effectLine ||
      record.test !== proof.test || record.assertion !== proof.assertion || record.sourceHash !== receipt.sourceHash ||
      record.baseline !== plan.gitProtection?.head || record.runner !== receipt.runner || record.project !== receipt.project || record.target !== receipt.target ||
      record.operator !== 'negate_condition' || record.replacement !== '!(' + record.condition + ')' ||
      record.originalHash !== plan.gitProtection?.files?.find(file => file.path === record.path)?.hash || record.mutantHash === record.originalHash ||
      !result.codeRefs?.some(ref => ref.path === record.path && ref.line === record.line) || mutationOutcome(record) !== 'killed')
    throw Error('Every verified obligation needs a matching killed mutation with original passes and two failures at its exact assertion · ' + result.id);
}

export function renderMutations(plan, mutations) {
  const t = translator(plan);
  const lines = ['# ' + t('Mutation checks'), '', t('A killed mutation demonstrates detection of the specific introduced defect, not every possible defect.'), ''];
  for (const record of mutations.values()) {
    lines.push('## ' + record.id, '', md(record.entry) + ' · ' + md(record.obligation) + ' · ' + t({killed:'Mutation detected',survived:'Mutation survived',inconclusive:'Mutation inconclusive'}[mutationOutcome(record)]), '',
      md(record.path) + ':' + record.line, '', '[' + t('Execution') + '](mutations/' + record.id + '.json)', '');
  }
  return lines.join('\n');
}
