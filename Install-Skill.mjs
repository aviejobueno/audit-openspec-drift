// Cross-platform project skill installer. Run with Node.js 22.20 or newer.
import { existsSync, lstatSync, readFileSync, mkdirSync, copyFileSync, realpathSync, writeFileSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { canonicalLanguage } from './.github/skills/audit-openspec-drift/scripts/localization.mjs';
const repository = dirname(fileURLToPath(import.meta.url));
const files = ['SKILL.md','references/historical.md','references/multitenant.md','scripts/audit.mjs','scripts/baseline.mjs','scripts/behavior.mjs','scripts/plan.mjs','scripts/read_trx.py','scripts/reports.mjs','scripts/localization.mjs','locales/en.json','locales/es.json','settings.json'];
const paths = {copilot:'.github',codex:'.agents',claude:'.claude'};
try {
 const args=process.argv.slice(2), options={};
 for(let i=0;i<args.length;i++) {
  const key=args[i];
  if(!['--project','--release','--agent','--language','--update','--dry-run'].includes(key) || Object.hasOwn(options,key)) throw Error('Invalid argument: '+key);
  if(['--update','--dry-run'].includes(key)) { options[key]=true; continue; }
  const value=args[i+1];
  if(typeof value!=='string' || !value.trim() || value.startsWith('--'))
   throw Error('Missing value for '+key+'. Set the project path, release and agent explicitly; see guide section 3.');
  options[key]=value;
  i++;
 }
 if(!options['--project'] || !/^v\d+\.\d+\.\d+$/.test(options['--release']||'') || !paths[options['--agent']] || !options['--language']) throw Error('Usage: node Install-Skill.mjs --project PATH --release vX.Y.Z --agent copilot|codex|claude --language LANGUAGE [--update] [--dry-run]');
 const outputLanguage=canonicalLanguage(options['--language']);
 const project=realpathSync(options['--project']);
 if(!lstatSync(join(project,'openspec')).isDirectory()) throw Error('The project must contain an openspec directory.');
 const source=join(repository,'.github/skills/audit-openspec-drift');
 const version=readFileSync(join(source,'SKILL.md'),'utf8').match(/^  version: "(\d+\.\d+\.\d+)"\s*$/m)?.[1];
 if(options['--release']!=='v'+version) throw Error('Selected release does not match the skill metadata.');
 if(existsSync(join(repository,'.git'))) {
  const git=(step,...args)=>{
   const command=['-C',repository,...args];
   const result=spawnSync('git',command,{encoding:'utf8',windowsHide:true});
   if(result.error || result.status!==0) {
    const outcome=result.error ? 'Git process error: '+(result.error.code || result.error.message)
     : result.signal ? 'Git terminated by signal: '+result.signal : 'Git exit code: '+result.status;
    const detail=result.error?.message || result.stderr?.trim() || result.stdout?.trim() || 'Git returned no diagnostic text.';
    throw Error('Cannot verify release checkout ('+step+').\nCommand: git '+command.map(arg=>JSON.stringify(arg)).join(' ')+
     '\n'+outcome+'\n'+detail+'\nThe target project has not been changed.');
   }
   return result.stdout.trim();
  };
  if(git('source HEAD','rev-parse','--verify','HEAD')!==git('release tag '+options['--release'],'rev-parse','--verify','refs/tags/'+options['--release']+'^{commit}')) throw Error('Source checkout must match the selected release tag.');
  if(git('managed source files','status','--porcelain','--','Install-Skill.mjs','Install-Skill.ps1',...files.map(f=>'.github/skills/audit-openspec-drift/'+f))) throw Error('Source release has modified managed files.');
 }
 let destination=project;
 for(const part of [paths[options['--agent']],'skills','audit-openspec-drift']) {destination=join(destination,part);if(existsSync(destination)&&lstatSync(destination).isSymbolicLink())throw Error('Destination cannot traverse symbolic links.');}
 if(existsSync(destination)&&!options['--update']) throw Error('Skill exists. Use --update to replace managed files.');
 for(const file of files) {const from=join(source,file),to=join(destination,file);if(!lstatSync(from).isFile())throw Error('Missing source file '+file);let parent=dirname(to);while(parent.startsWith(destination)&&parent!==destination){if(existsSync(parent)&&lstatSync(parent).isSymbolicLink())throw Error('Destination cannot traverse symbolic links.');parent=dirname(parent)}if(existsSync(to)&&lstatSync(to).isSymbolicLink())throw Error('Destination cannot be a symbolic link.');}
 if(!options['--dry-run']) for(const file of files){const to=join(destination,file);mkdirSync(dirname(to),{recursive:true});copyFileSync(join(source,file),to)}
 if(!options['--dry-run']) writeFileSync(join(destination,'settings.json'),JSON.stringify({schemaVersion:1,outputLanguage},null,2)+'\n');
 console.log((options['--dry-run']?'Preview ':'Installed ')+options['--release']+' for '+options['--agent']+' at '+destination+' (output language: '+outputLanguage+')');
} catch(error){console.error(error.message);process.exitCode=1}
