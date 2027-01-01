// A pending release tag is local to PR validation. A remote tag is created only after merge.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateCatalogue,maintain} from './update-versions.mjs';
import {allowedVersions} from './publish-version.mjs';
const versionPattern=/^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
function git(root,args,allowFailure=false){const r=spawnSync('git',args,{cwd:root,encoding:'utf8',windowsHide:true,maxBuffer:16*1024*1024});if((r.error||r.status!==0)&&!allowFailure)throw Error('Git '+args[0]+' failed: '+(r.stderr||r.error?.message||''));return r;}
function show(root,ref,path){const r=git(root,['show',ref+':'+path]);return r.stdout;}
export function candidate(root,version,base='origin/main') {
 if(!versionPattern.test(version||''))throw Error('Invalid release version.');
 const current=validateCatalogue(JSON.parse(readFileSync(resolve(root,'releases.json'),'utf8')));
 const previous=validateCatalogue(JSON.parse(show(root,base,'releases.json')));
 if(!allowedVersions(previous.latest).includes(version)||current.latest!==version||current.versions.length!==previous.versions.length+1)throw Error('Release catalogue must add exactly the next version.');
 if(JSON.stringify(current.versions.slice(0,-1))!==JSON.stringify(previous.versions))throw Error('Release must preserve all previous catalogue entries.');
 if(current.versions.at(-1)?.tag!==version||!current.versions.at(-1)?.notes)throw Error('Release needs a new version and bilingual notes.');
 const skill=readFileSync(resolve(root,'.github/skills/audit-openspec-drift/SKILL.md'),'utf8').match(/^  version: "([0-9.]+)"\s*$/m)?.[1];
 if('v'+skill!==version)throw Error('Release metadata does not match the candidate.');
 return current;
}
export function preview(root,version){
 candidate(root,version);
 if(git(root,['show-ref','--verify','--quiet','refs/tags/'+version],true).status===0)throw Error('Release tag already exists; refuse preview.');
 git(root,['-c','user.name=Release validation','-c','user.email=release-validation@example.invalid','tag','-a',version,'-m','Local validation only']);
 maintain(root,'check');
 return version;
}
export function finalize(root,version,mergeSha,baseSha){
 if(!/^[a-f0-9]{40,64}$/.test(mergeSha||'')||!/^[a-f0-9]{40,64}$/.test(baseSha||''))throw Error('Invalid merged commit identity.');
 if(git(root,['rev-parse','HEAD']).stdout.trim()!==mergeSha)throw Error('Checkout is not the merged commit.');
 if(git(root,['merge-base','--is-ancestor',mergeSha,'origin/main'],true).status!==0)throw Error('Merged commit is not on main.');
 candidate(root,version,baseSha);
 const remote=git(root,['ls-remote','--tags','origin','refs/tags/'+version]).stdout.trim();
 if(remote){const existing=git(root,['ls-remote','--tags','origin','refs/tags/'+version+'^{}']).stdout.trim();const target=(existing||remote).split(/\s/)[0];if(target===mergeSha)return {version,commit:mergeSha,alreadyPublished:true};throw Error('Existing remote tag points elsewhere; never replace it.');}
 if(git(root,['show-ref','--verify','--quiet','refs/tags/'+version],true).status===0)throw Error('Unexpected local tag exists.');
 git(root,['-c','user.name=github-actions[bot]','-c','user.email=41898282+github-actions[bot]@users.noreply.github.com','tag','-a',version,'-m','Release '+version,mergeSha]);
 maintain(root,'check');
 git(root,['push','origin','refs/tags/'+version]);
 return {version,commit:mergeSha,alreadyPublished:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try {const [action,version,merge,base]=process.argv.slice(2);if(action==='preview')console.log(preview(process.cwd(),version));else if(action==='finalize')console.log(JSON.stringify(finalize(process.cwd(),version,merge,base)));else throw Error('Use preview VERSION or finalize VERSION MERGE BASE.');}catch(error){console.error(error.message);process.exitCode=1;}
}
