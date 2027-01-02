// Prepares one release commit and annotated tag. Publishing is a separate explicit command.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCatalogue, maintain } from './update-versions.mjs';

const pattern = /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const files = ['README.md','audit-openspec-drift-guide-en.md','audit-openspec-drift-guide-es.md',
  '.github/skills/audit-openspec-drift/SKILL.md','.github/skills/audit-openspec-drift/references/historical.md',
  'openspec/specs/audit-openspec-drift/spec.md'];
const bot = ['-c','user.name=github-actions[bot]','-c','user.email=41898282+github-actions[bot]@users.noreply.github.com'];
function git(root,args,allowFailure=false) {
  const result = spawnSync('git',args,{cwd:root,encoding:'utf8',shell:false,windowsHide:true,maxBuffer:16*1024*1024});
  if ((result.error || result.status !== 0) && !allowFailure)
    throw Error(`Git ${args[0]} failed. ${result.stderr || result.error?.message || ''}`);
  return result;
}
const output = (root,...args) => git(root,args).stdout.trim();
function clean(root) {
  if (output(root,'branch','--show-current') !== 'main') throw Error('Run release preparation from main.');
  if (output(root,'status','--porcelain','--untracked-files=all')) throw Error('The checkout must be clean.');
}
export { git as releaseGit, output as gitOutput, clean as requireCleanMain };

const statePath = root => resolve(root,output(root,'rev-parse','--git-path','audit-release-state.json'));

export function allowedVersions(tag) {
  if (!pattern.test(tag)) throw Error('Invalid semantic release version.');
  const [major,minor,patch] = tag.slice(1).split('.').map(Number);
  if (![major,minor,patch].every(Number.isSafeInteger)) throw Error('Version number is too large.');
  return [`v${major+1}.0.0`,`v${major}.${minor+1}.0`,`v${major}.${minor}.${patch+1}`];
}

// Preserve historical version numbers and policy anchors while updating the current walkthrough.
export function updateReleaseText(source, old, version) {
  const blocks=[];
  const protectedSource=source.replace(/<!-- (obsolete-notices(?:-es)?|release-history|release-policy(?:-es)?|published-release-history):start -->[\s\S]*?<!-- \1:end -->/g,
    block=>{const key='@@PRESERVED-RELEASE-BLOCK-'+blocks.length+'@@';blocks.push(block);return key;});
  const expression=new RegExp('(?<![0-9])'+old.replaceAll('.','\\.')+'(?![0-9])','g');
  return protectedSource.replace(expression,version.slice(1)).replace(/@@PRESERVED-RELEASE-BLOCK-(\d+)@@/g,(_,i)=>blocks[Number(i)]);
}
function validNotes(value) {
  return typeof value==='string' && value.trim().length>0 && value.length<=16000 &&
    !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value) && !/^#{1,3}\s/m.test(value) && !/<!--\s*release-history:/i.test(value);
}
export function withReleaseNotes(version,notesEn,notesEs) {
  if(!pattern.test(version||'')||!validNotes(notesEn)||!validNotes(notesEs))throw Error('Provide English and Spanish release notes; use prose or lists without level 1-3 headings.');
  return {en:notesEn.trim(),es:notesEs.trim()};
}

export function prepare(root,{version,summary,notesEn,notesEs}) {
  if (!pattern.test(version || '') || typeof summary !== 'string' || !summary.trim() ||
      summary.length > 1000 || /[\r\n|<>]/.test(summary)) throw Error('Provide a semantic version and a one-line release summary.');
  clean(root);
  maintain(root,'check');
  const catalogue = validateCatalogue(JSON.parse(readFileSync(resolve(root,'releases.json'),'utf8')));
  const highest = catalogue.versions.map(v => v.tag).sort((a,b) => {
    const x=a.slice(1).split('.').map(Number),y=b.slice(1).split('.').map(Number);
    return y[0]-x[0] || y[1]-x[1] || y[2]-x[2];
  })[0];
  if (catalogue.versions.some(v => v.tag === version) || git(root,['show-ref','--verify','--quiet','refs/tags/'+version],true).status === 0)
    throw Error('That version already exists. Published versions are never replaced.');
  if (!allowedVersions(highest).includes(version))
    throw Error('Choose the next major, minor or patch version after ' + highest + '.');
  const entry = resolve(root,'.github/skills/audit-openspec-drift/SKILL.md');
  const old = readFileSync(entry,'utf8').match(/^  version: "([0-9.]+)"\s*$/m)?.[1];
  if (!old || (!catalogue.versions.some(v => v.tag === 'v'+old) && !allowedVersions(highest).includes('v'+old)))
    throw Error('The source skill version must be published or an exact next development version.');
  const original = files.map(file => [file,readFileSync(resolve(root,file),'utf8')]);
  if (!original.every(([,text]) => text.includes(old))) throw Error('Current release documentation is incomplete.');
  const base = output(root,'rev-parse','HEAD');
  if (output(root,'rev-parse','origin/main') !== base)
    throw Error('Start from the fetched origin/main revision before preparing a release.');
  const notes=withReleaseNotes(version,notesEn,notesEs);
  // Prepare all document updates before writing any file.
  const updated=original.map(([file,text])=>{
    let next=updateReleaseText(text,old,version);
    return [file,next];
  });
  for(const [file,text] of updated) writeFileSync(resolve(root,file),text);
  catalogue.latest = version;
  catalogue.versions.push({tag:version,status:'supported',summary:summary.trim(),replacement:null,reason:null,notes});
  writeFileSync(resolve(root,'releases.json'),JSON.stringify(catalogue,null,2)+'\n');
  maintain(root,'render');
  const changed = [...files,'releases.json','VERSIONS.md','RELEASE_NOTES.md'];
  git(root,['add','--',...changed]);
  git(root,['diff','--cached','--check']);
  git(root,[...bot,'commit','-m',`Release ${version}`]);
  const commit = output(root,'rev-parse','HEAD');
  git(root,[...bot,'tag','-a',version,'-m',`${version}\n\n${summary.trim()}`]);
  const state = {schemaVersion:1,version,base,commit};
  writeFileSync(statePath(root),JSON.stringify(state,null,2)+'\n');
  maintain(root,'check');
  return state;
}

export function publish(root) {
  clean(root);
  if (!existsSync(statePath(root))) throw Error('No prepared release. Run prepare first.');
  const state = JSON.parse(readFileSync(statePath(root),'utf8'));
  if (state.schemaVersion !== 1 || !pattern.test(state.version) || !/^[a-f0-9]{40,64}$/.test(state.commit) ||
      !/^[a-f0-9]{40,64}$/.test(state.base)) throw Error('Invalid prepared release state.');
  if (output(root,'rev-parse','HEAD') !== state.commit || output(root,'rev-parse',state.version+'^{commit}') !== state.commit ||
      output(root,'rev-parse','HEAD^') !== state.base) throw Error('Prepared commit, tag and baseline must match.');
  maintain(root,'check');
  if (output(root,'rev-parse','origin/main') !== state.base) throw Error('main changed. Start preparation again.');
  const branch = 'release/' + state.version;
  // The tag exists locally for validation only. The remote tag is created after PR merge.
  git(root,['-c','push.followTags=false','push','origin','HEAD:refs/heads/'+branch]);
  return {...state,branch};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)),'..');
  try {
    const command = process.argv[2];
    if (command === 'prepare') console.log(JSON.stringify(prepare(root,{
      version:process.env.RELEASE_VERSION,summary:process.env.RELEASE_SUMMARY,
      notesEn:process.env.RELEASE_NOTES_EN,notesEs:process.env.RELEASE_NOTES_ES
    }),null,2));
    else if (command === 'publish') console.log(JSON.stringify(publish(root),null,2));
    else throw Error('Use prepare or publish. prepare reads RELEASE_VERSION, RELEASE_SUMMARY, RELEASE_NOTES_EN and RELEASE_NOTES_ES.');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
