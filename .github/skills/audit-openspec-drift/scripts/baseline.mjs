// Preserve the bytes of Git-tracked files without resetting a branch or touching untracked files.
import { createHash, randomUUID } from 'node:crypto';
import { chmodSync, closeSync, constants, copyFileSync, existsSync, lstatSync, mkdirSync, openSync, readSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';

function digestFile(path) {
  const hash=createHash('sha256'), buffer=Buffer.allocUnsafe(1024*1024), fd=openSync(path,'r');
  try { for (let count; (count=readSync(fd,buffer,0,buffer.length,null))>0;) hash.update(buffer.subarray(0,count)); }
  finally { closeSync(fd); }
  return hash.digest('hex');
}
function git(root, ...args) {
  const result = spawnSync('git', ['--no-optional-locks', ...args], {cwd:root, encoding:'utf8', maxBuffer:64*1024*1024, timeout:120000, windowsHide:true});
  if (result.error || result.status !== 0) throw Error('Cannot inspect Git state: ' + args[0]);
  return result.stdout;
}
function safePath(root, path, createParents=false) {
  if (!path || isAbsolute(path) || path.includes('\\') || path.split('/').some(part => !part || part === '.' || part === '..'))
    throw Error('Unsupported tracked path.');
  let current = root;
  const parts = path.split('/');
  for (const part of parts.slice(0,-1)) {
    current = join(current,part);
    if (!existsSync(current) && createParents) mkdirSync(current);
    if (!lstatSync(current).isDirectory()) throw Error('Tracked path contains a link or non-directory: ' + path);
  }
  const file = resolve(current,parts.at(-1));
  if (relative(root,file).startsWith('..' + sep)) throw Error('Tracked path escapes the repository.');
  return file;
}
function identity(root) {
  const top = git(root,'rev-parse','--show-toplevel').trim();
  const normalize = value => process.platform === 'win32' ? realpathSync.native(value).toLowerCase() : realpathSync.native(value);
  if (normalize(top) !== normalize(root)) throw Error('Start the audit at the Git repository root.');
  const branch = git(root,'symbolic-ref','--quiet','--short','HEAD').trim();
  const head = git(root,'rev-parse','--verify','HEAD').trim();
  if (!branch || !head) throw Error('An attached branch and commit are required.');
  return {branch,head};
}
function tracked(root) {
  const flags=git(root,'ls-files','-v','-z').split('\0').filter(Boolean);
  if (flags.some(value => value[0] !== 'H'))
    throw Error('Tracked files with skip-worktree, assume-unchanged or merge flags are unsupported.');
  return git(root,'ls-files','--stage','-z').split('\0').filter(Boolean).map(row => {
    const match = row.match(/^(100644|100755) ([0-9a-f]+) 0\t([\s\S]+)$/);
    if (!match) throw Error('Symlinks, submodules, conflicts or unsupported tracked entries require manual review.');
    if (match[3].split('/').includes('.audit-openspec-runs')) throw Error('Audit output must not be tracked by Git.');
    return {path:match[3], gitMode:match[1], object:match[2]};
  });
}
function assertIndex(root, expected) {
  if (git(root,'diff','--cached','--name-only','-z') !== '') throw Error('The Git index changed. Stop and review it; no automatic reset was performed.');
  if (JSON.stringify(tracked(root)) !== JSON.stringify(expected)) throw Error('The tracked file list or index changed.');
}
export function requireCleanAuditRoot(root) {
  identity(root);
  if (git(root,'status','--porcelain=v1','--untracked-files=no') !== '') throw Error('The branch has tracked or staged changes. Start with a clean branch.');
  tracked(root); // Also rejects tracked audit outputs and unsupported index entries.
}
export function captureBaseline(root, dir) {
  const id = identity(root);
  if (git(root,'status','--porcelain=v1','--untracked-files=no') !== '') throw Error('The branch has tracked or staged changes. Start with a clean branch.');
  const entries = tracked(root);
  const folder=join(dir,'tracked-baseline');
  if (existsSync(folder)) throw Error('This run has an incomplete initialization and no saved plan. Preserve its existing artifacts and start with a new --id. Do not delete baseline backups to force a retry.');
  mkdirSync(folder,{mode:0o700});
  const files=entries.map((entry,index) => {
    const file=safePath(root,entry.path), st=lstatSync(file);
    if (!st.isFile() || st.isSymbolicLink()) throw Error('Tracked source must be a regular file: '+entry.path);
    const backup=String(index), destination=join(folder,backup);
    copyFileSync(file,destination,constants.COPYFILE_EXCL);
    if (process.platform!=='win32') chmodSync(destination,0o600);
    const hash=digestFile(destination);
    if (digestFile(file)!==hash) throw Error('A tracked file changed during backup: '+entry.path);
    return {...entry,backup,hash,mode:st.mode & 0o777};
  });
  assertIndex(root,entries);
  if (git(root,'status','--porcelain=v1','--untracked-files=no') !== '' || JSON.stringify(identity(root)) !== JSON.stringify(id))
    throw Error('The repository changed while the baseline was captured.');
  return {...id,files};
}
export function verifyBaseline(root, dir, base, restore=false) {
  if (!base || !Array.isArray(base.files) || JSON.stringify(identity(root)) !== JSON.stringify({branch:base.branch,head:base.head}))
    throw Error('The branch or commit changed. Stop; no automatic checkout or reset was performed.');
  const entries=base.files.map(({path,gitMode,object})=>({path,gitMode,object}));
  assertIndex(root,entries);
  // Verify every backup before making the first restoration.
  const backups=base.files.map(file => {
    if (!/^\d+$/.test(file.backup) || !/^[a-f0-9]{64}$/.test(file.hash)) throw Error('Invalid baseline manifest.');
    const path=join(dir,'tracked-baseline',file.backup), st=lstatSync(path);
    if (!st.isFile() || st.isSymbolicLink()) throw Error('Invalid baseline backup.');
    if (digestFile(path)!==file.hash) throw Error('Baseline backup is damaged.');
    return path;
  });
  const changes=[];
  const current=[];
  for (let i=0;i<base.files.length;i++) {
    const item=base.files[i];
    let path;
    try { path=safePath(root,item.path,restore); } catch (error) { throw Error('Cannot safely access tracked file '+item.path+': '+error.message); }
    let same=false, currentHash=null;
    if (existsSync(path)) {
      const st=lstatSync(path);
      if (!st.isFile() || st.isSymbolicLink()) throw Error('Tracked file was replaced by a link or non-file: '+item.path);
      currentHash=digestFile(path);
      same=currentHash===item.hash && (process.platform==='win32' || (st.mode & 0o777)===item.mode);
    }
    if (!same) {
      changes.push(item.path);
      current.push({item,index:i,path,currentHash});
    }
  }
  if (restore) {
    if (current.length) {
      const recovery=join(dir,'recovery');
      if (!existsSync(recovery)) mkdirSync(recovery,{mode:0o700});
      if (!lstatSync(recovery).isDirectory()) throw Error('Invalid recovery directory.');
      const quarantine=join(recovery,randomUUID());
      mkdirSync(quarantine,{mode:0o700});
      const records=current.map(({item,index,path,currentHash}) => {
        if (currentHash !== null) {
          const currentStat=lstatSync(path);
          if (!currentStat.isFile() || currentStat.isSymbolicLink()) throw Error('Tracked file is no longer a regular file: '+item.path);
          const target=join(quarantine,String(index));
          copyFileSync(path,target,constants.COPYFILE_EXCL);
          if (process.platform!=='win32') chmodSync(target,0o600);
          if (digestFile(target)!==currentHash) throw Error('A tracked file changed while saving recovery: '+item.path);
        }
        return {path:item.path,backup:currentHash === null ? null : String(index)};
      });
      writeFileSync(join(quarantine,'manifest.json'),JSON.stringify(records,null,2)+'\n',{flag:'wx',mode:0o600});
      for (const {item,index,path,currentHash} of current) {
        if (JSON.stringify(identity(root)) !== JSON.stringify({branch:base.branch,head:base.head})) throw Error('The branch or commit changed during restoration.');
        safePath(root,item.path,true);
        if (existsSync(path) && (!lstatSync(path).isFile() || lstatSync(path).isSymbolicLink())) throw Error('Tracked file is no longer a regular file: '+item.path);
        if (currentHash === null ? existsSync(path) : !existsSync(path) || digestFile(path)!==currentHash)
          throw Error('A tracked file changed during restoration: '+item.path);
        const temp=join(dirname(path),'.audit-restore-'+randomUUID());
        copyFileSync(backups[index],temp,constants.COPYFILE_EXCL);
        if (process.platform!=='win32') chmodSync(temp,item.mode);
        renameSync(temp,path);
      }
    }
    assertIndex(root,entries);
    if (JSON.stringify(identity(root)) !== JSON.stringify({branch:base.branch,head:base.head}) || git(root,'status','--porcelain=v1','--untracked-files=no') !== '')
      throw Error('Restoration could not be verified. Stop and inspect the repository.');
    verifyBaseline(root,dir,base,false);
  } else if (changes.length || git(root,'status','--porcelain=v1','--untracked-files=no') !== '') {
    throw Error('Tracked files changed. Stop and inspect the repository.');
  }
  return changes;
}
