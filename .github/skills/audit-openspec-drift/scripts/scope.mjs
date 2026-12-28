// Resolve scope as data, without reading files that may need baseline recovery.
import { existsSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
export function specScope(input) {
  if(typeof input!=='string' || !input || input!==input.trim() || /[\\:\x00-\x1f]/.test(input) || input.startsWith('/'))throw Error('Use a capability or project-relative Markdown path under openspec/specs with forward slashes.');
  let path=input.startsWith('openspec/specs/')?input:'openspec/specs/'+input;
  if(!/\.(?:md|markdown)$/i.test(path))path+='/spec.md';
  if(path.split('/').some(part=>!part || part==='.' || part==='..'))throw Error('The spec path cannot contain empty, dot or parent segments.');
  const relative=path.slice('openspec/specs/'.length);
  const name=relative.endsWith('/spec.md')?relative.slice(0,-8):relative;
  if(!name)throw Error('Choose a specific spec.');
  return {type:'spec',path,name};
}
export function scopeFolders(scope) {
  return [scope.type==='change'?'changes':'specs',...scope.name.split('/').map(part=>encodeURIComponent(part).replaceAll('.', '%2E'))];
}
export function checkScope(root,scope) {
  let current=root;
  const parts=scope.path.split('/');
  for(const [index,part] of parts.entries()) {
    current=join(current,part);
    if(!existsSync(current))throw Error('The selected scope does not exist: '+scope.path);
    const stat=lstatSync(current);
    if(stat.isSymbolicLink() || (index<parts.length-1 || scope.type==='change'?!stat.isDirectory():!stat.isFile()))throw Error('The selected scope must contain regular files/directories without symbolic links.');
  }
  const result=spawnSync('git',['--no-optional-locks','ls-files',...(scope.type==='spec'?['--error-unmatch']:[]),'--',scope.path],{cwd:root,encoding:'utf8',windowsHide:true});
  if(result.error || result.status!==0 || !result.stdout.trim())throw Error('The selected scope must be tracked by Git: '+scope.path);
}
export function changeScope(input) {
  if(typeof input!=='string' || !input || input!==input.trim() || /[\\:\x00-\x1f]/.test(input) || input.startsWith('/'))throw Error('Use a change ID or project-relative directory under openspec/changes.');
  const path=input.startsWith('openspec/changes/')?input:'openspec/changes/'+input;
  if(path.split('/').some(part=>!part || part==='.' || part==='..'))throw Error('Invalid change path.');
  const name=path.slice('openspec/changes/'.length);
  if(name==='archive')throw Error('Choose one change, not the archive collection.');
  return {type:'change',path,name};
}
