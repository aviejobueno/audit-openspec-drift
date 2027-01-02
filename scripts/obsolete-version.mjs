// Changes support status on main. Existing tags and their versioned documentation are read-only.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCatalogue, maintain, retainedRelease } from './update-versions.mjs';
import { releaseGit as git, gitOutput as output, requireCleanMain } from './publish-version.mjs';

const pattern = /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const managed = ['README.md','VERSIONS.md','RELEASE_NOTES.md','releases.json',
  'audit-openspec-drift-guide-en.md','audit-openspec-drift-guide-es.md'];
const bot = ['-c','user.name=github-actions[bot]','-c','user.email=41898282+github-actions[bot]@users.noreply.github.com'];
const statePath = root => resolve(root,output(root,'rev-parse','--git-path','audit-obsolete-state.json'));
const tags = root => output(root,'for-each-ref','--format=%(refname) %(objectname)','refs/tags');

export function obsoleteCatalogue(input,{version,replacement,reason}) {
  validateCatalogue(input);
  if (!pattern.test(version || '') || !pattern.test(replacement || '') || typeof reason !== 'string' ||
      !reason.trim() || reason.length > 1000 || /[\x00-\x1f|<>]/.test(reason))
    throw Error('Provide a version, a supported replacement and a one-line reason.');
  if (version === replacement) throw Error('The replacement must be a different supported version.');
  const data = structuredClone(input);
  const entry = data.versions.find(v => v.tag === version);
  if (!entry) throw Error('The selected version is not in the catalogue.');
  if (entry.status === 'obsolete') throw Error('The selected version is already obsolete.');
  if (retainedRelease(version)) throw Error('Releases from v1.5.0 onward are protected and cannot be declared obsolete.');
  if (!data.versions.some(v => v.tag === replacement && v.status === 'supported'))
    throw Error('The replacement must exist and remain supported.');
  Object.assign(entry,{status:'obsolete',replacement,reason:reason.trim()});
  // Retarget older withdrawal notices that relied on this replacement.
  for (const other of data.versions)
    if (other.status === 'obsolete' && other.replacement === version) other.replacement = replacement;
  data.latest = data.versions.filter(v => v.status === 'supported').map(v => v.tag).sort((a,b) => {
    const x=a.slice(1).split('.').map(Number), y=b.slice(1).split('.').map(Number);
    return y[0]-x[0] || y[1]-x[1] || y[2]-x[2];
  })[0];
  return validateCatalogue(data);
}

export function prepareObsolete(root,options) {
  requireCleanMain(root);
  maintain(root,'check');
  const original = JSON.parse(readFileSync(resolve(root,'releases.json'),'utf8'));
  const data = obsoleteCatalogue(original,options);
  const base = output(root,'rev-parse','HEAD');
  if (output(root,'rev-parse','origin/main') !== base)
    throw Error('Start from the fetched origin/main revision before changing support status.');
  const tagRefs = tags(root);
  writeFileSync(resolve(root,'releases.json'),JSON.stringify(data,null,2)+'\n');
  maintain(root,'render');
  maintain(root,'check');
  git(root,['add','--',...managed.filter(file => existsSync(resolve(root,file)))]);
  git(root,['diff','--cached','--check']);
  git(root,[...bot,'commit','-m',`Declare ${options.version} obsolete`]);
  const state = {schemaVersion:1,version:options.version,replacement:options.replacement,
    reason:options.reason.trim(),base,commit:output(root,'rev-parse','HEAD'),tagRefs};
  if (tags(root) !== tagRefs) throw Error('Tag references changed during status preparation.');
  writeFileSync(statePath(root),JSON.stringify(state,null,2)+'\n');
  return state;
}

export function publishObsolete(root) {
  requireCleanMain(root);
  if (!existsSync(statePath(root))) throw Error('No prepared support-status change. Run prepare first.');
  const state = JSON.parse(readFileSync(statePath(root),'utf8'));
  if (state.schemaVersion !== 1 || !/^[a-f0-9]{40,64}$/.test(state.commit) ||
      !/^[a-f0-9]{40,64}$/.test(state.base) || typeof state.tagRefs !== 'string')
    throw Error('Invalid support-status state.');
  if (output(root,'rev-parse','HEAD') !== state.commit || output(root,'rev-parse','HEAD^') !== state.base)
    throw Error('The prepared support-status commit and baseline must match.');
  if (tags(root) !== state.tagRefs) throw Error('Tag references changed. Published tags must be preserved.');
  const changed = output(root,'diff','--name-only',state.base,state.commit).split(/\r?\n/);
  if (changed.some(file => !managed.includes(file))) throw Error('Only support-status files may be published.');
  const original = JSON.parse(output(root,'show',state.base+':releases.json'));
  const expected = obsoleteCatalogue(original,state);
  const actual = JSON.parse(readFileSync(resolve(root,'releases.json'),'utf8'));
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw Error('The prepared catalogue differs from the requested change.');
  maintain(root,'check');
  // An explicit main ref and disabled followTags keep all tag refs untouched.
  git(root,['-c','push.followTags=false','push','--atomic','origin','HEAD:refs/heads/main']);
  return state;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)),'..');
  try {
    if (process.argv[2] === 'prepare') console.log(JSON.stringify(prepareObsolete(root,{
      version:process.env.OBSOLETE_VERSION,replacement:process.env.REPLACEMENT_VERSION,reason:process.env.OBSOLETE_REASON
    }),null,2));
    else if (process.argv[2] === 'publish') console.log(JSON.stringify(publishObsolete(root),null,2));
    else throw Error('Use prepare or publish. prepare reads OBSOLETE_VERSION, REPLACEMENT_VERSION and OBSOLETE_REASON.');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
