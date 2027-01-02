import { translator, configuredLocalization } from './localization.mjs';
// Entry and batch IDs are stable within a single saved plan.
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { discoverTestDeclarations, mapScenarioTestTitles } from './test-traceability.mjs';

// The installed skill entry point is the source of the release version.
export const skillVersion = readFileSync(new URL('../SKILL.md', import.meta.url), 'utf8')
  .match(/^  version: "(\d+\.\d+\.\d+)"\s*$/m)?.[1];
if (!skillVersion) throw Error('Missing semantic release version in SKILL.md metadata.');

export const runsDirectory = '.audit-openspec-runs';
const stdio = { encoding:'utf8', maxBuffer:64*1024*1024, timeout:120000, windowsHide:true };
function cli(args, allowFailure = false) {
  const win = process.platform === 'win32';
  if (win && args.some(a => !/^[a-zA-Z0-9._/-]+$/.test(a))) throw Error('Unsupported argument for the Windows launcher.');
  const r = spawnSync(win ? 'cmd.exe' : 'openspec', win ? ['/d','/c','openspec',...args] : args,
    { ...stdio, env:{...process.env,OPENSPEC_TELEMETRY:'0',OPENSPEC_NO_UPDATE_CHECK:'1'} });
  if (r.error || (r.status !== 0 && !(allowFailure && r.status === 1)))
    throw Error('Failed to run openspec ' + args[0] + '. Check the CLI, project root and permissions. ' + (r.error?.message || r.stderr?.trim() || 'Exit code ' + r.status));
  return r.stdout.trim();
}
export const minimumOpenSpecVersion = '2.3.0';
export function requireSupportedVersion(version) {
  // Stable SemVer only: a prerelease is not evidence that the final contract exists.
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.exec(version);
  if (!match) throw Error('Unsupported OpenSpec version "' + version + '". A stable semantic version >= ' + minimumOpenSpecVersion + ' is required; prerelease and unrecognized versions are not supported.');
  const parts=match.slice(1,4).map(Number);
  if (!parts.every(Number.isSafeInteger) || parts[0]<2 || (parts[0]===2 && parts[1]<3))
    throw Error('OpenSpec ' + version + ' is not supported. Minimum required version: ' + minimumOpenSpecVersion + '. Upgrade OpenSpec before starting the audit.');
  return version;
}
export function checkVersion(expected) {
  const version = requireSupportedVersion(cli(['--version']));
  if (expected && version !== expected)
    throw Error('OpenSpec version changed during this audit: recorded ' + expected + ', installed ' + version + '. Restore the recorded version to resume, or start a new run ID.');
  return version;
}
export function compatibilityError(version, command, detail) {
  return Error('OpenSpec ' + version + ' is incompatible with Audit OpenSpec Drift: ' + command + ' does not provide the required CLI contract. ' + detail + ' Audit stopped; no batch will be reviewed or accepted. Use a compatible stable OpenSpec version >= ' + minimumOpenSpecVersion + ' (2.3.0 is the reference version), or update the skill.');
}
export function validateCliOutput(version, args, value) {
  const command='openspec '+args.join(' ')+' --json';
  const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
  const array=(xs,test)=>Array.isArray(xs) && xs.every(test);
  const text=x=>typeof x==='string';
  const count=x=>Number.isSafeInteger(x) && x>=0;
  const warnings=value?.warnings===undefined || array(value.warnings,object);
  const root=object(value?.root) && text(value.root.path) && value.root.path.length>0;
  let valid=object(value) && root && warnings;
  if (args[0]==='list') valid &&= args.includes('--specs')
    ? array(value.specs,x=>object(x) && text(x.id) && x.id.length>0 && count(x.requirementCount))
    : array(value.changes,x=>object(x) && text(x.name) && x.name.length>0);
  else if (args[0]==='validate') valid &&= array(value.items,x=>object(x) && text(x.id) && text(x.type) && typeof x.valid==='boolean');
  else if (args[0]==='show') valid &&= text(value.id) && array(value.requirements,x=>object(x) && text(x.name) && array(x.scenarios,y=>object(y) && text(y.name)));
  else if (args[0]!=='context') valid=false;
  if (!valid) throw compatibilityError(version,command,'Expected root.path as a nonempty string and ' + (args[0]==='list' ? (args.includes('--specs') ? 'specs[] with string id and nonnegative integer requirementCount.' : 'changes[] with string name.') : args[0]==='validate' ? 'items[] with string id/type and boolean valid.' : args[0]==='show' ? 'a string id and requirements[] with string name and scenarios[] containing string name.' : 'a JSON object for the resolved context.') + ' Fields are missing or have an unsupported type.');
  return value;
}
export function readOpenSpec(version,args,store='') {
  let raw;
  try {raw=cli([...args,'--json',...(store?['--store',store]:[])],args[0]==='validate');}
  catch(error){throw compatibilityError(version,'openspec '+args.join(' '),'Check installation, project configuration and permissions. '+error.message);}
  let value;try{value=JSON.parse(raw);}catch{throw compatibilityError(version,'openspec '+args.join(' '),'The command returned invalid JSON.');}
  return validateCliOutput(version,args,value);
}
function git(cwd, ...args) {
  const r = spawnSync('git',['--no-optional-locks',...args],{...stdio,cwd});
  return r.status === 0 ? r.stdout : null;
}
const ignored = new Set([runsDirectory,'.git','bin','obj','node_modules','.angular','.nuget','.vs','.idea','.venv',
  'coverage','dist','TestResults','__pycache__','.terraform','.cache']);
function walk(dir, visit, skipIgnored = true, prefix = '') {
  for (const item of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)) {
    if ((skipIgnored && ignored.has(item.name)) || item.name === '.git') continue;
    const name = prefix+item.name, path = join(dir,item.name);
    if (item.isDirectory()) walk(path, visit, skipIgnored, name+'/');
    else visit(name, path, item.isFile());
  }
}
function revision(root) {
  const hash = createHash('sha256');
  const head = git(root,'rev-parse','--verify','HEAD')?.trim() || null;
  const changes = git(root,'status','--porcelain=v1','-z','--no-renames','--untracked-files=no','--','.');
  function entry(name, path, regular) {
    hash.update(JSON.stringify(name));
    const stat = lstatSync(path);
    // Use metadata for large files and common secret paths.
    if (!regular || stat.size > 16*1024*1024 || /(^|\/)(\.env|\.npmrc|\.netrc|secrets?([./]|$)|.*\.(pfx|pem|key)$)/i.test(name))
      hash.update(JSON.stringify([stat.size,stat.mtimeMs]));
    else hash.update(createHash('sha256').update(readFileSync(path)).digest());
  }
  if (changes === null) {
    if (head) throw Error('Cannot read Git status.');
    walk(root, entry);
  } else {
    const top = git(root,'rev-parse','--show-toplevel')?.trim();
    if (!top) throw Error('Cannot resolve the Git root.');
    for (const change of changes.split('\0').filter(Boolean).sort()) {
      const path = resolve(top,change.slice(3)), name = relative(root,path).split(sep).join('/');
      const parts = name.split('/');
      if (parts.includes(runsDirectory)) continue;
      // Ignore untracked build output. Always include changes to tracked files.
      if (change.startsWith('?? ') && parts.slice(0,-1).some(d=>ignored.has(d))) continue;
      hash.update(change);
      if (existsSync(path)) entry(name,path,lstatSync(path).isFile());
    }
  }
  // This release protects Git-tracked files; untracked and ignored files are outside the baseline.
  return {head,fingerprint:hash.digest('hex')};
}
export function snapshot(project, specRoot) {
  return {code:revision(project), ...(specRoot===project?{}:{specs:revision(specRoot)})};
}
export function checkBaseline(p) {
  if (p.project !== realpathSync.native('.') || JSON.stringify(snapshot(p.project,p.specRoot)) !== JSON.stringify(p.baseline))
    throw Error('The revision or monitored files changed. Preserve existing reports and restore the original baseline or choose a new --id.');
}

// Match common English and Spanish capability names without changing source identifiers.
function priority(id) {
  if (/tenant|auth|identidad|identit|permission|permiso|aislamiento|isolation|seguridad|security|acceso|access/i.test(id)) return 0;
  if (/cache|datos|data|api|storage|persist|queue|message|cola|mensaje/i.test(id)) return 1;
  return 2;
}
// Read physical headings independently of the CLI. Keep line numbers stable across
// CRLF, BOM, duplicate names, fenced examples, and commented-out requirements.
function headings(lines, issue, t) {
  const result = [];
  let fence, comment = false;
  for (const [index, raw] of lines.entries()) {
    if (fence) {
      if (fence.test(raw)) fence = undefined;
      continue;
    }
    const opening = !comment && raw.match(/^ {0,3}(`{3,}|~{3,})/);
    if (opening) {
      fence = new RegExp('^ {0,3}' + opening[1][0] + '{' + opening[1].length + ',}\\s*$');
      continue;
    }
    let line = raw;
    if (comment) {
      const end = raw.indexOf('-->');
      if (end < 0) continue;
      line = raw.slice(end + 3);
      comment = false;
    }
    line = line.replace(/<!--.*?-->/g, '');
    const start = line.indexOf('<!--');
    if (start >= 0) {
      comment = true;
      line = line.slice(0, start);
    }
    const match = line.match(/^ {0,3}(#{1,6})[ \t]*(.+?)\s*$/);
    if (!match) {
      // Older drafts sometimes used bold list items instead of headings.
      if (/^\s*(?:[-*+]\s+)?(?:\*\*)?(?:Requirement|Scenario)\s*:/i.test(line))
        issue(index + 1, t('Check a possible rule outside a Markdown heading'));
      continue;
    }
    const title = match[2].replace(/[ \t]+#+$/, '').trim();
    result.push({level: match[1].length, title, line: index + 1});
  }
  if (fence || comment) issue(lines.length, t('Unclosed code fence or comment. Inspect the remaining text manually.'));
  return result;
}

function sourceLines(path) {
  const bytes = readFileSync(path);
  return new TextDecoder('utf-8', {fatal:true}).decode(bytes).replace(/\r\n?/g, '\n').split('\n');
}

// Preserve distinct occurrences, even if a stale spec reuses the same title.
// Nonstandard sections stay visible for review without silently approving old rules.
function scan(lines, warn, t) {
  const requirements = [];
  const issues = [];
  let current, section = '', sectionCount = 0;
  const issue = (line, reason) => {
    issues.push({line, reason});
    warn(reason + t(' at line ') + line);
  };
  const sections = headings(lines, issue, t);
  for (const [index, heading] of sections.entries()) {
    const {level, line, title} = heading;
    const end = (sections[index + 1]?.line ?? (lines.length + 1)) - 1;
    const body = lines.slice(line, end).join('\n').replace(/<!--[\s\S]*?-->/g, '').trim();
    const req = title.match(/^Requirement\s*:\s*(.*)$/i);
    const scenario = title.match(/^Scenario\s*:\s*(.*)$/i);
    if (level <= 2 && !req && !scenario) {
      current = undefined;
      section = title.toLowerCase();
      if (section === 'requirements') sectionCount++;
      continue;
    }
    const standard = section === 'requirements' && sectionCount === 1;
    if (req || (level === 3 && !scenario && section === 'requirements')) {
      const name = req ? req[1] : title;
      const manual = !standard || !req || !name || !body || level !== 3;
      if (manual) warn(t('Check nonstandard requirement at line ') + line);
      current = {name: name || t('Untitled requirement'), line, end, manual, empty: !body, scenarios: []};
      requirements.push(current);
    } else if (scenario || (level === 4 && current)) {
      if (!current) {
        issue(line, t('Scenario without a parent requirement'));
        continue;
      }
      const name = scenario ? scenario[1] : title;
      const manual = current.manual || !scenario || !name || !body || level !== 4;
      if (manual) warn(t('Check incomplete or nonstandard scenario at line ') + line);
      current.scenarios.push({name: name || t('Untitled scenario'), line, end, manual, empty: !body});
    } else if (level === 3) {
      current = undefined;
    }
  }
  return {requirements, issues};
}

// Expose each written postcondition as a separate review obligation. Prose may
// contain several effects on one line. The agent must split those semantically.
function effectLines(lines, block, scenario) {
  const targets = [];
  let afterThen = false, fence = null;
  const body = lines.slice(block.line, block.end).join('\n')
    .replace(/<!--[\s\S]*?(?:-->|$)/g, comment => comment.replace(/[^\n]/g, ' ')).split('\n');
  for (let line = block.line + 1; line <= block.end; line++) {
    const text = body[line - block.line - 1].trim();
    if (fence) {
      if (fence.test(text)) fence = null;
      continue;
    }
    const start = text.match(/^(`{3,}|~{3,})/);
    if (start) {
      fence = new RegExp('^' + start[1][0] + '{' + start[1].length + ',}$');
      continue;
    }
    if (!scenario) {
      if (/\b(?:SHALL|MUST|SHOULD)\b/i.test(text)) targets.push(line);
      continue;
    }
    const step = text.replace(/^[-*+]\s+/, '').replace(/[*_]/g, '').match(/^(GIVEN|WHEN|THEN|AND|BUT)\b/i)?.[1]?.toUpperCase();
    if (step === 'THEN') afterThen = true;
    if (step === 'GIVEN' || step === 'WHEN') afterThen = false;
    if (afterThen && step) targets.push(line);
  }
  return targets.length ? targets : [block.line];
}

function equivalentOutline(requirements, cliRequirements) {
  if (!Array.isArray(cliRequirements) || cliRequirements.length !== requirements.length) return false;
  return requirements.every((req, i) => {
    const other = cliRequirements[i];
    return req.name === other?.name && other.scenarios?.length === req.scenarios.length &&
      req.scenarios.every((scenario, j) => scenario.name === other.scenarios[j]?.name);
  });
}

// Include the actual acceptance conditions in the live task. Never copy entire
// specification bodies into the persistent plan. Long sections still have exact ranges.
export function taskEntries(plan, batch) {
  if (!batch.path || batch.unreadable) return batch.entries;
  const lines = sourceLines(join(plan.specRoot, batch.path));
  const excerpt = (first, last) => {
    const text = lines.slice(first - 1, last).join('\n').trim();
    return text.length <= 4000 ? text : text.slice(0, 4000) + '\n[Read the remaining source lines in the spec.]';
  };
  return batch.entries.map(entry => {
    if (!entry.requirementLine) return entry;
    const source = {requirementText: excerpt(entry.requirementLine, entry.requirementEnd)};
    if (entry.type === 'scenario') source.scenarioText = excerpt(entry.line, entry.end);
    return {...entry, ...source};
  });
}

function collectDocuments(specRoot, listed, warn, trackedSpecs, t, scope) {
  const root = join(specRoot, 'openspec', 'specs');
  if (existsSync(root) && !lstatSync(root).isDirectory())
    throw Error('The specs root must be a regular directory. Check links and the selected store.');
  const docs = [];
  const found = new Set();
  if (existsSync(root)) walk(root, (name, path, regular) => {
    if (scope && scope.path!=='openspec/specs/'+name) return;
    if (!trackedSpecs.has('openspec/specs/' + name)) {
      if (/\.(?:md|markdown)$/i.test(name)) warn(t('Untracked specification excluded from the committed audit · ') + name);
      return;
    }
    const canonical = name.endsWith('/spec.md');
    if (regular && !/\.(?:md|markdown)$/i.test(name)) return;
    const capability = canonical ? name.slice(0, -8) : name;
    if (canonical) found.add(capability);
    if (!regular) warn(t('Skipped link or special file. Manual review required · ') + name);
    else if (!canonical) warn(t('Additional Markdown to classify · ') + name);
    else if (!listed.has(capability)) warn(t('Missing from the CLI inventory · ') + capability);
    docs.push({name, capability, canonical, regular});
  }, false);
  for (const capability of listed.keys()) {
    if (scope && scope.path!=='openspec/specs/'+capability+'/spec.md') continue;
    if (found.has(capability)) continue;
    if (typeof capability !== 'string' || /[:\\]/.test(capability) ||
        capability.split('/').some(part => !part || part === '.' || part === '..'))
      throw Error('Invalid capability path in the CLI inventory.');
    const name = capability + '/spec.md';
    warn(t('Expected document missing · ') + name);
    docs.push({name, capability, canonical:true, regular:false});
  }
  if (!docs.length) throw Error('No specifications found. Check the selected root before starting the audit.');
  return docs.sort((a,b) => priority(a.capability) - priority(b.capability) || a.name.localeCompare(b.name, 'en'));
}

function collectChangeDocuments(project,scope,warn,t) {
  const tracked=new Set((git(project,'ls-files','-z','--',scope.path) || '').split('\0').filter(Boolean));
  const docs=[];
  walk(join(project,scope.path),(name,path,regular)=>{
    const relative=scope.path+'/'+name;
    if(!/\.(?:md|markdown)$/i.test(name))return;
    if(!tracked.has(relative)){warn(t('Untracked change document excluded from the committed review · ')+relative);return;}
    if(!regular)throw Error('Change documents must be regular files.');
    const capability=name.startsWith('specs/') && name.endsWith('/spec.md')?name.slice(6,-8):scope.name+' / '+name;
    docs.push({name,path:relative,capability,canonical:false,regular:true});
  },false);
  if(!docs.length)throw Error('No tracked Markdown documents found in the selected change.');
  return docs.sort((a,b)=>a.path.localeCompare(b.path,'en'));
}

export function createPlan(id, batchSize, store, localization = configuredLocalization(), scope = null) {
  const t=translator({localization});
  const version=checkVersion();
  const extra = store ? ['--store', store] : [];
  const read = (...args) => {
    let raw;
    try { raw=cli([...args, '--json', ...extra], args[0] === 'validate'); }
    catch (error) {
      throw compatibilityError(version,'openspec '+args.join(' '),
        'The required command could not be executed. Check project configuration, CLI installation and permissions as well as version compatibility. '+error.message);
    }
    let value;
    try { value=JSON.parse(raw); }
    catch { throw compatibilityError(version,'openspec '+args.join(' ')+' --json','The command returned invalid JSON.'); }
    return validateCliOutput(version,args,value);
  };
  const project = realpathSync.native('.');
  function resolvedRoot(value, command) {
    try { return realpathSync.native(value.root.path); }
    catch { throw compatibilityError(version,'openspec '+command,'The returned project root cannot be resolved. Check project configuration and permissions.'); }
  }
  const specRoot = resolvedRoot(read('context'), 'context');
  if (project !== specRoot) throw Error('External or separate OpenSpec stores are not supported by tracked-file restoration.');
  if (!store && project !== specRoot && existsSync(join(project, 'openspec', 'specs')))
    throw Error('OpenSpec resolved a different root. Select the intended project or specify --store.');
  const initial = snapshot(project, specRoot);
  const warnings = new Set();
  const warn = text => warnings.add(text);
  function checkedRead(...args) {
    const value=read(...args);
    if (resolvedRoot(value,args.join(' ')) !== specRoot)
      throw compatibilityError(version,'openspec '+args.join(' '),'The command returned an inconsistent project root.');
    return value;
  }
  const inventory = checkedRead('list', '--specs');
  if (!Array.isArray(inventory?.specs) || inventory.warnings?.length)
    warn(t('Check the CLI spec inventory against files on disk.'));
  const allListed = new Map((inventory?.specs || []).map(s => [s.id, s.requirementCount]));
  if (allListed.size !== (inventory?.specs?.length || 0)) warn(t('The inventory contains duplicate capabilities.'));
  const trackedOutput=git(project,'ls-files','-z');
  const trackedPaths=(trackedOutput || '').split('\0').filter(Boolean);
  const trackedSpecs=new Set(trackedPaths.filter(path=>path.startsWith('openspec/specs/')));
  const testInventory=discoverTestDeclarations(project,trackedPaths);
  if(trackedOutput===null){testInventory.complete=false;testInventory.limitations.push('tracked_file_list_unavailable');}
  const listed=new Map([...allListed].filter(([id]) => trackedSpecs.has('openspec/specs/' + id + '/spec.md')));
  const docs = scope?.type==='change'?collectChangeDocuments(project,scope,warn,t):collectDocuments(specRoot, listed, warn, trackedSpecs, t, scope);
  function changes(archived) {
    const list = checkedRead('list', ...(archived ? ['--archived'] : []));
    if (!Array.isArray(list?.changes) || list.warnings?.length)
      warn(t('Check the ') + (archived ? t('archived') : t('active')) + t(' change inventory.'));
    return (list?.changes || []).map(change => change.name).sort();
  }
  const activeChanges = changes(false), archivedChanges = changes(true);
  const validation = checkedRead('validate', '--all', '--strict');
  if (!Array.isArray(validation?.items)) warn(t('Cannot read CLI validation results.'));
  for (const item of validation?.items || [])
    if (!item.valid && (!scope || item.type==='config' || (scope.type==='spec' && item.type==='spec' && scope.path==='openspec/specs/'+item.id+'/spec.md') || (scope.type==='change' && item.type==='change' && scope.path.endsWith('/'+item.id)))) warn(t('Strict validation failed · ') + item.type + ' ' + item.id);

  const batches = [];
  let requirements = 0, scenarios = 0, sequence = 0;
  for (const doc of docs) {
    const {name, capability, canonical} = doc;
    const entries = [];
    const path = doc.path || 'openspec/specs/' + name;
    const note = text => warn(path + ' · ' + text);
    function add(entry) {
      entries.push({id:'E' + String(++sequence).padStart(5, '0'), ...entry});
    }
    function manual(reason, line) {
      add({type:'document', requirement:t('Manual source review'), scenario:reason, line, manual:true});
    }
    let lines;
    if (doc.regular) {
      try { lines = sourceLines(join(specRoot, path)); }
      catch { note(t('Unreadable file or invalid UTF-8.')); }
    }
    if (!lines) {
      manual(t('Missing, linked or unreadable document'));
    } else {
      const parsed = scan(lines, note, t);
      const reqs = parsed.requirements;
      if (canonical) {
        // A malformed source document is an audit finding, not proof of an incompatible CLI.
        const sourceInvalid=validation.items.some(item=>item.type==='spec' && item.id===capability && !item.valid);
        const shown = capability.startsWith('-') || sourceInvalid ? null : checkedRead('show', capability, '--type', 'spec', '--no-interactive');
        if (shown?.id !== capability || listed.get(capability) !== reqs.length ||
            !equivalentOutline(reqs, shown?.requirements)) {
          note(t('CLI and physical headings disagree. Check the entire document.'));
          manual(t('Reconcile the CLI inventory with the original Markdown'), 1);
        }
      }
      for (const {reason, line} of parsed.issues) manual(reason, line);
      if (!reqs.length && !entries.length) manual(t('Classify this document and locate any obligations'), 1);
      if (!reqs.length) note(t('No readable requirements detected.'));
      const names = new Set();
      for (const req of reqs) {
        requirements++;
        if (names.has(req.name)) note(t('Duplicate requirement at line ') + req.line);
        names.add(req.name);
        if (!req.scenarios.length) note(t('No scenarios for requirement at line ') + req.line);
        const common = {requirement:req.name, requirementLine:req.line, requirementEnd:req.end};
        const scenarioIds = [];
        const seen = new Set();
        for (const scenario of req.scenarios) {
          scenarios++;
          if (seen.has(scenario.name)) note(t('Duplicate scenario at line ') + scenario.line);
          seen.add(scenario.name);
          add({...common, type:'scenario', scenario:scenario.name, line:scenario.line,
            end:scenario.end, manual:scenario.manual || !canonical, empty:scenario.empty,
            effectLines:effectLines(lines, scenario, true),
            testLinkage:mapScenarioTestTitles(scenario,lines,testInventory)});
          scenarioIds.push(entries.at(-1).id);
        }
        // Children must be reviewed first even if a requirement spans batches.
        add({...common, type:'requirement', scenario:t('Full requirement'), line:req.line,
          manual:req.manual || !canonical, empty:req.empty, scenarioCount:req.scenarios.length,
          scenarioIds, effectLines:effectLines(lines, req, false)});
      }
    }
    for (let i = 0; i < entries.length; i += batchSize) {
      batches.push({id:'B' + String(batches.length + 1).padStart(4,'0'), capability, path,
        unreadable:!lines, entries:entries.slice(i, i + batchSize)});
    }
  }
  batches.push({id:'final-review', capability:t(scope?.type==='change'?'Change review':scope?'Spec review':'Cross-capability review'), entries:[]});
  const plan = {
    format:1, skillVersion, scope:scope || {type:'historical'}, outputLanguage:localization.language, localization, id, runToken:randomUUID(), createdAt:new Date().toISOString(), version, cliContract:1, project, specRoot,
    store, batchSize, baseline:initial, activeChanges, archivedChanges, warnings:[...warnings],
    testTraceability:{format:1,method:'executable_given_when_then_and_test_title_tokens',scannedFiles:testInventory.scannedFiles,
      indexedCases:testInventory.cases.length,complete:testInventory.complete,limitations:testInventory.limitations},
    capabilities:docs.filter(doc => doc.canonical).length, documents:docs.length, requirements, scenarios, batches
  };
  checkBaseline(plan);
  return plan;
}
