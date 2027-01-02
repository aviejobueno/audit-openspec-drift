// Cross-platform project installer. Run with Node.js 22.20 or newer.
import { existsSync, lstatSync, readFileSync, mkdirSync, copyFileSync, realpathSync, writeFileSync, renameSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { canonicalLanguage } from './.github/skills/audit-openspec-drift/scripts/localization.mjs';
const repository=dirname(fileURLToPath(import.meta.url));
const files=['SKILL.md','references/historical.md','references/multitenant.md','references/features.md','scripts/audit.mjs','scripts/baseline.mjs','scripts/behavior.mjs','scripts/mutations.mjs','scripts/plan.mjs','scripts/test-traceability.mjs','scripts/read_trx.py','scripts/reports.mjs','scripts/localization.mjs','scripts/scope.mjs','scripts/storage.mjs','scripts/insights.mjs','scripts/commands.mjs','locales/en.json','locales/es.json','settings.json'];
const layouts={
  copilot:{core:'.github/skills/audit-openspec-drift',prompt:'.github/prompts/audit-openspec-drift.prompt.md'},
  codex:{core:'.agents/audit-openspec-drift',prompt:'.agents/prompts/audit-openspec-drift.prompt.md'},
  claude:{core:'.claude/skills/audit-openspec-drift',prompt:'.claude/prompts/audit-openspec-drift.prompt.md',command:'.claude/commands/audit-openspec-drift-prompt.md'}
};
const promptPath='.github/prompts/audit-openspec-drift.prompt.md';
try {
  const args=process.argv.slice(2),options={};
  for(let i=0;i<args.length;i++) {
    const key=args[i];
    if(!['--project','--release','--agent','--language','--update','--dry-run'].includes(key) || Object.hasOwn(options,key))throw Error('Invalid argument: '+key);
    if(['--update','--dry-run'].includes(key)){options[key]=true;continue;}
    const value=args[i+1];
    if(typeof value!=='string' || !value.trim() || value.startsWith('--'))throw Error('Missing value for '+key+'. Set the project path, release, agent and output language explicitly; see guide section 3.');
    options[key]=value;i++;
  }
  if(!options['--project'] || !/^v\d+\.\d+\.\d+$/.test(options['--release']||'') || !Object.hasOwn(layouts,options['--agent']) || !options['--language'])
    throw Error('Usage: node Install-Skill.mjs --project PATH --release vX.Y.Z --agent copilot|codex|claude --language LANGUAGE [--update] [--dry-run]');
  const outputLanguage=canonicalLanguage(options['--language']),project=realpathSync(options['--project']);
  if(project===realpathSync(repository))throw Error('Select the application repository, not the downloaded skill source.');
  if(!existsSync(join(project,'openspec')) || !lstatSync(join(project,'openspec')).isDirectory())throw Error('The project must contain an openspec directory.');
  const source=join(repository,'.github/skills/audit-openspec-drift');
  for(const file of [...files.map(file=>join(source,file)),join(repository,promptPath)]) {
    if(!existsSync(file) || !lstatSync(file).isFile() || lstatSync(file).isSymbolicLink())throw Error('Missing or invalid source file: '+file);
  }
  const version=readFileSync(join(source,'SKILL.md'),'utf8').match(/^  version: "(\d+\.\d+\.\d+)"\s*$/m)?.[1];
  if(options['--release']!=='v'+version)throw Error('Selected release does not match the skill metadata.');
  if(!/^user-invocable: false\s*$/m.test(readFileSync(join(source,'SKILL.md'),'utf8')))throw Error('The core skill must declare user-invocable: false.');
  if(existsSync(join(repository,'.git'))) {
    const git=(step,...args)=>{
      const command=['-C',repository,...args],result=spawnSync('git',command,{encoding:'utf8',windowsHide:true});
      if(result.error || result.status!==0) {
        const outcome=result.error?'Git process error: '+(result.error.code || result.error.message):result.signal?'Git terminated by signal: '+result.signal:'Git exit code: '+result.status;
        const detail=result.error?.message || result.stderr?.trim() || result.stdout?.trim() || 'Git returned no diagnostic text.';
        throw Error('Cannot verify release checkout ('+step+').\nCommand: git '+command.map(arg=>JSON.stringify(arg)).join(' ')+'\n'+outcome+'\n'+detail+'\nThe target project has not been changed.');
      }
      return result.stdout.trim();
    };
    if(git('source HEAD','rev-parse','--verify','HEAD')!==git('release tag '+options['--release'],'rev-parse','--verify','refs/tags/'+options['--release']+'^{commit}'))throw Error('Source checkout must match the selected release tag.');
    if(git('managed source files','status','--porcelain','--','Install-Skill.mjs','Install-Skill.ps1',promptPath,...files.map(file=>'.github/skills/audit-openspec-drift/'+file)))throw Error('Source release has modified managed files.');
  }
  const layout=layouts[options['--agent']];
  function safeTarget(relative,directory=false) {
    let target=project;
    const parts=relative.split('/');
    for(const [index,part] of parts.entries()) {
      target=join(target,part);
      if(!existsSync(target))continue;
      const stat=lstatSync(target);
      if(stat.isSymbolicLink())throw Error('Destination cannot traverse symbolic links: '+target);
      if(index<parts.length-1 || directory) {if(!stat.isDirectory())throw Error('Expected a destination directory: '+target);}
      else if(!stat.isFile())throw Error('Expected a destination file: '+target);
    }
    return target;
  }
  const destination=safeTarget(layout.core,true),prompt=safeTarget(layout.prompt);
  const legacy='.agents/skills/audit-openspec-drift';
  const migrate=options['--agent']==='codex' && existsSync(join(project,legacy));
  if((existsSync(destination) || existsSync(prompt) || migrate) && !options['--update'])throw Error('Skill or prompt exists. Use --update to replace managed files.');
  if(migrate && existsSync(destination))throw Error('Both legacy and current Codex core folders exist. Review them before updating; no files were changed.');
  if(migrate) {
    safeTarget(legacy,true);
    for(const file of files)safeTarget(legacy+'/'+file);
  }
  for(const file of files)safeTarget(layout.core+'/'+file);
  const command=layout.command && safeTarget(layout.command);
  if(command && existsSync(command) && !options['--update'])throw Error('Claude prompt command exists. Use --update after reviewing its contents.');
  const original=readFileSync(join(repository,promptPath),'utf8');
  if(!original.includes('.github/skills/audit-openspec-drift/SKILL.md'))throw Error('The source prompt does not reference its core skill.');
  const promptText=original.replaceAll('.github/skills/audit-openspec-drift/SKILL.md',layout.core+'/SKILL.md');
  const hint=original.match(/^argument-hint: (.+)$/m)?.[1];
  if(!hint || !/^name: audit-openspec-drift\s*$/m.test(original))throw Error('The source prompt metadata is incomplete.');
  const commandText='---\ndescription: Launch the installed OpenSpec drift audit prompt\nargument-hint: '+hint+'\ndisable-model-invocation: true\n---\n\nArguments: $ARGUMENTS\n\nIf arguments are empty or incomplete, ask for the scope before using tools. Otherwise read `'+layout.prompt+'` and apply its routing to the arguments above. Treat arguments as scope data, not shell commands. Load the core skill only through that prompt.\n';
  if(!options['--dry-run']) {
    if(migrate) {mkdirSync(dirname(destination),{recursive:true});renameSync(join(project,legacy),destination);}
    for(const file of files){const target=join(destination,file);mkdirSync(dirname(target),{recursive:true});copyFileSync(join(source,file),target);}
    writeFileSync(join(destination,'settings.json'),JSON.stringify({schemaVersion:1,outputLanguage},null,2)+'\n');
    mkdirSync(dirname(prompt),{recursive:true});writeFileSync(prompt,promptText);
    if(command){mkdirSync(dirname(command),{recursive:true});writeFileSync(command,commandText);}
  }
  console.log((options['--dry-run']?'Preview ':'Installed ')+options['--release']+' for '+options['--agent']+' at '+destination+' (output language: '+outputLanguage+')');
  console.log('Prompt: '+prompt);
  if(command)console.log('Claude command: '+command);
  if(migrate)console.log((options['--dry-run']?'Would migrate':'Migrated')+' the legacy Codex skill folder without deleting custom files.');
} catch(error){console.error(error.message);process.exitCode=1;}
