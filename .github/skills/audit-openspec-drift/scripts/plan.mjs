// Entry and batch IDs are stable within a single saved plan.
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

export const runsDirectory = '.audit-openspec-runs';
const stdio = { encoding:'utf8', maxBuffer:64*1024*1024, timeout:120000, windowsHide:true };
function cli(args, allowFailure = false) {
  const win = process.platform === 'win32';
  if (win && args.some(a => !/^[a-zA-Z0-9._/-]+$/.test(a))) throw Error('Unsupported argument for the Windows launcher.');
  const r = spawnSync(win ? 'cmd.exe' : 'openspec', win ? ['/d','/c','openspec',...args] : args,
    { ...stdio, env:{...process.env,OPENSPEC_TELEMETRY:'0',OPENSPEC_NO_UPDATE_CHECK:'1'} });
  if (r.error || (r.status !== 0 && !(allowFailure && r.status === 1)))
    throw Error('Failed to run openspec ' + args[0] + '. Check the CLI, project root and permissions.');
  return r.stdout.trim();
}
export function checkVersion() {
  const version = cli(['--version']);
  if (version !== '2.3.0') throw Error('Expected OpenSpec 2.3.0 on PATH. Found ' + version);
}
function git(cwd, ...args) {
  const r = spawnSync('git',['--no-optional-locks',...args],{...stdio,cwd});
  return r.status === 0 ? r.stdout : null;
}
const ignored = new Set([runsDirectory,'.git','bin','obj','node_modules','.angular','.nuget','.vs','.idea','.venv',
  'coverage','dist','TestResults','__pycache__','.terraform','.cache']);
function walk(dir, visit, skipIgnored = true, prefix = '') {
  for (const item of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)) {
    if ((skipIgnored && ignored.has(item.name)) || [runsDirectory,'.git'].includes(item.name)) continue;
    const name = prefix+item.name, path = join(dir,item.name);
    if (item.isDirectory()) walk(path, visit, skipIgnored, name+'/');
    else visit(name, path, item.isFile());
  }
}
function revision(root) {
  const hash = createHash('sha256');
  const head = git(root,'rev-parse','--verify','HEAD')?.trim() || null;
  const changes = git(root,'status','--porcelain=v1','-z','--no-renames','--untracked-files=all','--','.');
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
  // Specs can live in directories ignored by Git.
  const specs = join(root,'openspec');
  if (existsSync(specs)) walk(specs,entry,false);
  return {head,fingerprint:hash.digest('hex')};
}
export function snapshot(project, specRoot) {
  return {code:revision(project), ...(specRoot===project?{}:{specs:revision(specRoot)})};
}
export function checkBaseline(p) {
  if (p.project !== realpathSync('.') || JSON.stringify(snapshot(p.project,p.specRoot)) !== JSON.stringify(p.baseline))
    throw Error('The revision or monitored files changed. Preserve existing reports and restore the original baseline or choose a new --id.');
}

// Match common English and Spanish capability names without changing source identifiers.
function priority(id) {
  if (/tenant|auth|identidad|identit|permission|permiso|aislamiento|isolation|seguridad|security|acceso|access/i.test(id)) return 0;
  if (/cache|datos|data|api|storage|persist|queue|message|cola|mensaje/i.test(id)) return 1;
  return 2;
}
export function createPlan(id, batchSize, store) {
  checkVersion();
  const extra = store ? ['--store',store] : [];
  const read = (...args) => JSON.parse(cli([...args,'--json',...extra],args[0]==='validate'));
  const project = realpathSync('.');
  const context = read('context');
  const specRoot = realpathSync(context.root.path);
  const initial = snapshot(project,specRoot);
  const inventory = read('list','--specs');
  if (specRoot !== realpathSync(inventory.root.path) || !Array.isArray(inventory.specs))
    throw Error('Cannot verify the inventory for the selected root.');
  const warnings = new Set();
  const warn = s => warnings.add(s);
  function changes(archived) {
    const list = read('list',...(archived?['--archived']:[]));
    if (list.warnings?.length) warn('The change list contains warnings. Check the directory structure.');
    return list.changes.map(c=>c.name).sort();
  }
  const activeChanges = changes(false), archivedChanges = changes(true);
  const validation = read('validate','--all','--strict');
  if (!Array.isArray(validation.items)) throw Error('Cannot read CLI validation results.');
  for (const item of validation.items) if (!item.valid) warn('Strict validation failed · '+item.type+' '+item.id);
  if (validation.summary?.totals?.failed && !warnings.size) warn('Strict validation reported errors.');
  const listed = new Map(inventory.specs.map(s=>[s.id,s.requirementCount]));
  if (listed.size !== inventory.specs.length) warn('The inventory contains duplicate capabilities.');
  const discovered = new Set();
  const specs = join(specRoot,'openspec','specs');
  if (existsSync(specs)) walk(specs,(name,path,regular)=>{
    if (!regular) return warn('Skipped link or special file · '+name);
    if (name.endsWith('/spec.md')) discovered.add(name.slice(0,-8));
    else if (/\.md$/i.test(name)) warn('Additional Markdown to classify · '+name);
  },false);
  for (const key of discovered) if (!listed.has(key)) warn('Missing from the CLI inventory · '+key);
  for (const key of listed.keys()) if (!discovered.has(key)) warn('Expected document missing · '+key);
  const ids = [...new Set([...listed.keys(),...discovered])].sort((a,b)=>priority(a)-priority(b)||a.localeCompare(b,'en'));
  if (!ids.length) throw Error('No specifications found. Check the selected root before starting the audit.');
  const batches = [];
  let requirements=0, scenarios=0, sequence=0;
  for (const capability of ids) {
    const entries = [];
    function addEntry(requirement, scenario, type) {
      entries.push({ id:'E'+String(++sequence).padStart(5,'0'), requirement, scenario, type });
      if (type==='scenario') scenarios++;
    }
    let reqs;
    try {
      if (capability.startsWith('-') || capability.split('/').some(x=>!x||x==='.'||x==='..') || !discovered.has(capability)) throw Error();
      const doc = read('show',capability,'--type','spec','--no-interactive');
      if (doc.id!==capability || !Array.isArray(doc.requirements)) throw Error();
      reqs = doc.requirements;
    } catch { warn('Manual review required · '+capability); }
    if (!reqs?.length) {
      addEntry('Review the entire document','No readable requirements','document');
      warn('Incomplete inventory · '+capability);
    } else {
      if (listed.get(capability)!==reqs.length) warn('Requirement count mismatch · '+capability);
      const names=new Set();
      for (const [i,r] of reqs.entries()) {
        requirements++;
        const req = r.name || 'Requirement '+(i+1);
        if (!r.name || names.has(req)) warn('Missing or duplicate requirement title · '+capability);
        names.add(req);
        if (!Array.isArray(r.scenarios) || !r.scenarios.length) {
          warn('Missing scenarios · '+capability+' · '+req);
          addEntry(req,'No scenarios detected','requirement');
          continue;
        }
        const seen = new Set();
        for (const [j,s] of r.scenarios.entries()) {
          if (!s.name || seen.has(s.name)) warn('Missing or duplicate scenario title · '+capability+' · '+req);
          seen.add(s.name);
          addEntry(req,s.name || 'Scenario '+(j+1),'scenario');
        }
      }
    }
    for (let i=0;i<entries.length;i+=batchSize) batches.push({
      id:'B'+String(batches.length+1).padStart(4,'0'),capability,
      path:'openspec/specs/'+capability+'/spec.md', entries:entries.slice(i,i+batchSize)
    });
  }
  batches.push({id:'final-review',capability:'Cross-capability review',entries:[]});
  const p={format:2,id,runToken:randomUUID(),createdAt:new Date().toISOString(),version:'2.3.0',project,specRoot,
    store,batchSize,baseline:initial,activeChanges,archivedChanges,warnings:[...warnings],capabilities:ids.length,requirements,scenarios,batches};
  checkBaseline(p);
  return p;
}
