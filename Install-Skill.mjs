// Cross-platform project skill installer. Run with Node.js 22.20 or newer.
import { existsSync, lstatSync, readFileSync, mkdirSync, copyFileSync, realpathSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const repository = dirname(fileURLToPath(import.meta.url));
const files = ['SKILL.md','references/historical.md','references/multitenant.md','scripts/audit.mjs','scripts/baseline.mjs','scripts/behavior.mjs','scripts/plan.mjs','scripts/read_trx.py','scripts/reports.mjs'];
const paths = {copilot:'.github',codex:'.agents',claude:'.claude'};
try {
 const args=process.argv.slice(2), options={};
 for(let i=0;i<args.length;i++) {
  const key=args[i];
  if(!['--project','--release','--agent','--update','--dry-run'].includes(key) || Object.hasOwn(options,key)) throw Error('Invalid argument: '+key);
  if(['--update','--dry-run'].includes(key)) { options[key]=true; continue; }
  const value=args[i+1];
  if(typeof value!=='string' || !value.trim() || value.startsWith('--'))
   throw Error('Missing value for '+key+'. Set the project path, release and agent explicitly; see guide section 3.');
  options[key]=value;
  i++;
 }
 if(!options['--project'] || !/^v\d+\.\d+\.\d+$/.test(options['--release']||'') || !paths[options['--agent']]) throw Error('Usage: node Install-Skill.mjs --project PATH --release vX.Y.Z --agent copilot|codex|claude [--update] [--dry-run]');
 const project=realpathSync(options['--project']);
 if(!lstatSync(join(project,'openspec')).isDirectory()) throw Error('The project must contain an openspec directory.');
 const source=join(repository,'.github/skills/audit-openspec-drift');
 const version=readFileSync(join(source,'SKILL.md'),'utf8').match(/^  version: "(\d+\.\d+\.\d+)"\s*$/m)?.[1];
 if(options['--release']!=='v'+version) throw Error('Selected release does not match the skill metadata.');
 if(existsSync(join(repository,'.git'))) {
  const git=(...args)=>{const r=spawnSync('git',['-C',repository,...args],{encoding:'utf8'});if(r.status!==0) throw Error('Cannot verify release checkout.');return r.stdout.trim()};
  if(git('rev-parse','HEAD')!==git('rev-parse','refs/tags/'+options['--release']+'^{commit}')) throw Error('Source checkout must match the selected release tag.');
  if(git('status','--porcelain','--','Install-Skill.mjs',...files.map(f=>'.github/skills/audit-openspec-drift/'+f))) throw Error('Source release has modified managed files.');
 }
 let destination=project;
 for(const part of [paths[options['--agent']],'skills','audit-openspec-drift']) {destination=join(destination,part);if(existsSync(destination)&&lstatSync(destination).isSymbolicLink())throw Error('Destination cannot traverse symbolic links.');}
 if(existsSync(destination)&&!options['--update']) throw Error('Skill exists. Use --update to replace managed files.');
 for(const file of files) {const from=join(source,file),to=join(destination,file);if(!lstatSync(from).isFile())throw Error('Missing source file '+file);let parent=dirname(to);while(parent.startsWith(destination)&&parent!==destination){if(existsSync(parent)&&lstatSync(parent).isSymbolicLink())throw Error('Destination cannot traverse symbolic links.');parent=dirname(parent)}if(existsSync(to)&&lstatSync(to).isSymbolicLink())throw Error('Destination cannot be a symbolic link.');}
 if(!options['--dry-run']) for(const file of files){const to=join(destination,file);mkdirSync(dirname(to),{recursive:true});copyFileSync(join(source,file),to)}
 console.log((options['--dry-run']?'Preview ':'Installed ')+options['--release']+' for '+options['--agent']+' at '+destination);
} catch(error){console.error(error.message);process.exitCode=1}
