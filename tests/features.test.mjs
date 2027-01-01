import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,cpSync,copyFileSync,readFileSync,writeFileSync,rmSync,existsSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync,spawn} from 'node:child_process';
import {validateInsights} from '../.github/skills/audit-openspec-drift/scripts/insights.mjs';
const skill='.github/skills/audit-openspec-drift';
function fixture(t,language='en'){
 const root=mkdtempSync(join(tmpdir(),'features audit ')),source=join(root,'source'),project=join(root,'project');t.after(()=>rmSync(root,{recursive:true,force:true}));
 mkdirSync(join(source,'.github'),{recursive:true});cpSync(resolve('.github/skills'),join(source,'.github/skills'),{recursive:true});cpSync(resolve('.github/prompts'),join(source,'.github/prompts'),{recursive:true});copyFileSync(resolve('Install-Skill.mjs'),join(source,'Install-Skill.mjs'));
 mkdirSync(join(project,'openspec/specs/booking'),{recursive:true});mkdirSync(join(project,'src'),{recursive:true});mkdirSync(join(project,'node_modules/vitest'),{recursive:true});
 const spec='# Booking\n\n## Purpose\n\nDescribe cancellation behavior for an isolated project.\n\n## Requirements\n\n### Requirement: Cancellation\nThe system SHALL refund and release capacity.\n\n#### Scenario: Cancel\n- **WHEN** a booking is cancelled\n- **THEN** refund the payment and release its capacity\n';
 writeFileSync(join(project,'openspec/specs/booking/spec.md'),spec);writeFileSync(join(project,'.gitignore'),'node_modules/\n');writeFileSync(join(project,'package.json'),JSON.stringify({type:'module',devDependencies:{vitest:'fixture'}}));
 writeFileSync(join(project,'src/app.js'),'export const refund = () => true;\nexport const capacity = () => true;\napp.post("/cancel", handler);\n');
 // The public-route candidate is static data for inventory; the executable product fixture is separate.
 writeFileSync(join(project,'src/behavior.js'),'export const refund = () => true;\nexport const capacity = () => true;\n');
 writeFileSync(join(project,'booking.test.js'),"import {refund,capacity} from './src/behavior.js';\ntest('refund', () => {\n  expect(refund()).toBe(true);\n});\ntest('capacity', () => {\n  expect(capacity()).toBe(true);\n});\n");
 const driver=`import {writeFileSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const rows=[];globalThis.test=(title,fn)=>{try{fn();rows.push({fullName:title,title,status:'passed',failureMessages:[]});}catch(error){rows.push({fullName:title,title,status:'failed',failureMessages:[error.stack]});}};
globalThis.expect=actual=>({toBe(expected){if(actual!==expected)throw Error('expect(actual).toBe(expected)');}});
await import(pathToFileURL(resolve('booking.test.js')));const output=process.argv.find(a=>a.startsWith('--outputFile=')).slice('--outputFile='.length);writeFileSync(output,JSON.stringify({testResults:[{name:resolve('booking.test.js'),assertionResults:rows}]}));process.exit(rows.some(r=>r.status==='failed')?1:0);`;
 writeFileSync(join(project,'node_modules/vitest/vitest.mjs'),driver);
 const version=readFileSync(join(source,skill,'SKILL.md'),'utf8').match(/^  version: "([0-9.]+)"/m)[1];
 const install=spawnSync(process.execPath,[join(source,'Install-Skill.mjs'),'--project',project,'--release','v'+version,'--agent','copilot','--language',language],{encoding:'utf8'});assert.equal(install.status,0,install.stderr);
 const controller=join(project,skill,'scripts/audit.mjs');
 const git=(...args)=>{const r=spawnSync('git',args,{cwd:project,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim()};git('init','-q');git('add','.');git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','Baseline');
 const run=(args,input)=>spawnSync(process.execPath,[controller,...args],{cwd:project,encoding:'utf8',input:input===undefined?undefined:JSON.stringify(input),timeout:90000});
 const ok=(args,input)=>{const r=run(args,input);assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout)};
 const dir=id=>join(project,'.audit-openspec-runs',id),plan=id=>JSON.parse(readFileSync(join(dir(id),'plan.json'),'utf8')).data;
 return {root,project,source,controller,git,run,ok,dir,plan,spec};
}
function obligations(entry){return ['refund','capacity'].map(id=>({id,condition:'A booking exists and cancellation is requested.',expected:id==='refund'?'Refund the payment.':'Release booking capacity.',prohibited:'No unrelated booking may be changed.',sourceLines:entry.effectLines||[entry.line]}));}
function review(task){return {runToken:task.runToken,batchId:task.batchId,review:'Review of cancellation; conclusions apply only to this fixture.',reverseReview:'The cancellation endpoint was inspected against the agreed rule.',findings:[],results:task.entries.map(e=>({id:e.id,status:'insufficient_evidence',risk:'P2',reasonCode:'no_test',expected:'Refund payment and release capacity.',observed:'No direct execution evidence assessed yet.',check:'No approved check has been accepted.',evidence:'The business effects still need direct assertions.',outcome:'not_run',action:'Review the existing direct assertions.',codeRefs:[],checkRefs:[],proofs:[],obligations:obligations(e)}))};}
function mapSurface(f,task,status='mapped'){if(task.surfaceCandidates.length)f.ok(['surfaces',...task.controllerArgs],{runToken:task.runToken,mappings:task.surfaceCandidates.map(s=>({surfaceId:s.id,status,entryIds:status==='mapped'?task.entries.map(e=>e.id):[],explanation:'Reviewed against cancellation behavior in this audit.'}))});}
function completeUnresolved(f,id,mode='observed'){let task=f.ok(['audit','--id',id,'--mode',mode]);mapSurface(f,task);while(task.action!=='complete')task=f.ok(['save',...task.controllerArgs],review(task));return task;}
function proofs(entry,receipt,repeat){return (repeat?['refund']:['refund','capacity']).map(name=>({execution:receipt.id,test:name,assertion:name==='refund'?3:6,effectLine:entry.effectLines[0],obligation:name,given:'A booking exists.',when:'Cancel it.',then:'Apply the required cancellation effect.',actual:repeat?'The expected refund assertion failed.':'The expected effect passed.',wouldFailIf:'The cancellation effect did not happen.',...(repeat?{repeat:repeat.id}:{})}));}
const runnerArgs=['--runner','vitest','--project','package.json','--target','booking.test.js'];
function mutationRequest(entry,receipt,name='refund',overrides={}){return {entry:entry.id,obligation:name,effectLine:entry.effectLines[0],execution:receipt.id,test:name,assertion:name==='refund'?3:6,path:'src/behavior.js',line:name==='refund'?1:2,condition:'true',reason:'Negating this result removes the required cancellation effect.',supportPaths:['node_modules'],...overrides};}
function conclusive(f,id,failing=false){let task=f.ok(['audit','--id',id]);mapSurface(f,task);const receipt=f.ok(['observe',...task.controllerArgs,...runnerArgs]);const repeat=failing?f.ok(['observe',...task.controllerArgs,...runnerArgs]):null;const data=review(task);for(const r of data.results){const e=task.entries.find(e=>e.id===r.id),evidence=proofs(e,receipt,repeat);if(!failing)for(const proof of evidence){const mutation=f.ok(['mutate',...task.controllerArgs,...runnerArgs],mutationRequest(e,receipt,proof.obligation));assert.equal(mutation.outcome,'killed',JSON.stringify({diagnostic:mutation.diagnostic,before:mutation.before?.cases,first:mutation.first?.cases,second:mutation.second?.cases,after:mutation.after?.cases}));proof.mutation=mutation.id;}Object.assign(r,{status:failing?'confirmed_drift':'verified',risk:failing?'P1':'-',outcome:failing?'fail':'pass',reasonCode:null,codeRefs:[{path:'src/behavior.js',line:1,symbol:'refund'},{path:'src/behavior.js',line:2,symbol:'capacity'}],checkRefs:[{path:'booking.test.js',line:3,symbol:'refund'},{path:'booking.test.js',line:6,symbol:'capacity'}],proofs:evidence});}task=f.ok(['save',...task.controllerArgs],data);return f.ok(['save',...task.controllerArgs],review(task));}

test('doctor explains readiness in the configured language without running project tests',t=>{
 const f=fixture(t,'es');const before=f.git('rev-parse','HEAD');const report=f.ok(['doctor','--id','ready']);assert.notEqual(report.readiness,'blocked');assert.equal(report.outputLanguage,'es');assert.ok(report.testProjects.some(p=>p.runner==='vitest'));
 assert.match(readFileSync(join(f.project,'.audit-openspec-runs/diagnostics/ready/report.md'),'utf8'),/^# Preparación del proyecto/);
 assert.equal(f.git('status','--porcelain','--untracked-files=no'),'');assert.equal(f.git('rev-parse','HEAD'),before);
 writeFileSync(join(f.project,'src/behavior.js'),'dirty source');const dirty=f.ok(['doctor']);assert.equal(dirty.readiness,'blocked');assert.equal(readFileSync(join(f.project,'src/behavior.js'),'utf8'),'dirty source');
});
test('static-only audits persist obligations and reports and reject all test execution paths',t=>{
 const f=fixture(t),task=f.ok(['audit','--id','static','--mode','static']);const result=f.run(['observe',...task.controllerArgs,'--runner','vitest','--project','package.json','--target','booking.test.js']);assert.equal(result.status,1);assert.match(result.stderr,/Static-only/);
 const adapter=join(f.root,'adapter.mjs');writeFileSync(adapter,"throw Error('must never run')");const run=f.run(['run',...task.controllerArgs,'--adapter',adapter]);assert.equal(run.status,1);assert.match(run.stderr,/Static-only/);
 const conclusiveData=review(task);Object.assign(conclusiveData.results[0],{status:'verified',risk:'-',outcome:'pass',reasonCode:null,codeRefs:[{path:'src/behavior.js',line:1,symbol:'refund'}],checkRefs:[{path:'booking.test.js',line:3,symbol:'refund'}]});const forbidden=f.run(['save',...task.controllerArgs],conclusiveData);assert.equal(forbidden.status,1);assert.match(forbidden.stderr,/Static-only/);
 mapSurface(f,task);const data=review(task);data.results[0].reasonCode='static_only';let next=f.ok(['save',...task.controllerArgs],data);next=f.ok(['save',...next.controllerArgs],review(next));assert.equal(next.action,'complete');assert.equal(next.executionMode,'static');assert.equal(next.testExecutions,0);assert.equal(next.declaredObligations,4);assert.equal(next.evidencedObligations,0);
 for(const name of ['obligations.md','public-behavior.md','decisions.md'])assert.ok(existsSync(join(f.dir('static'),name)));
 assert.match(readFileSync(join(f.dir('static'),'obligations.md'),'utf8'),/Release booking capacity/);
 const changed=f.run(['resume','--id','static','--mode','observed']);assert.equal(changed.status,1);assert.match(changed.stderr,/mode cannot change/);
});
test('every declared obligation requires a distinct direct assertion before verification',t=>{
 const f=fixture(t);const done=conclusive(f,'verified');assert.equal(done.counts.verified,1);assert.equal(done.declaredObligations,4);assert.equal(done.evidencedObligations,4);
 const task=f.ok(['audit','--id','missing']);const receipt=f.ok(['observe',...task.controllerArgs,'--runner','vitest','--project','package.json','--target','booking.test.js']);const data=review(task),r=data.results[0];Object.assign(r,{status:'verified',risk:'-',outcome:'pass',reasonCode:null,codeRefs:[{path:'src/behavior.js',line:1,symbol:'refund'}],checkRefs:[{path:'booking.test.js',line:3,symbol:'refund'}],proofs:proofs(task.entries[0],receipt).slice(0,1)});let result=f.run(['save',...task.controllerArgs],data);assert.equal(result.status,1);assert.match(result.stderr,/Every declared business obligation/);
 r.proofs.push({...r.proofs[0],obligation:'capacity'});result=f.run(['save',...task.controllerArgs],data);assert.equal(result.status,1);assert.match(result.stderr,/One assertion cannot establish two/);
});
test('verification requires executed mutations for each obligation and survives read-only status and rebuild',t=>{
 const f=fixture(t,'es'),task=f.ok(['audit','--id','mutations']),receipt=f.ok(['observe',...task.controllerArgs,...runnerArgs]);
 const data=review(task);
 for(const r of data.results){const e=task.entries.find(e=>e.id===r.id);Object.assign(r,{status:'verified',risk:'-',outcome:'pass',reasonCode:null,codeRefs:[{path:'src/behavior.js',line:1,symbol:'refund'},{path:'src/behavior.js',line:2,symbol:'capacity'}],checkRefs:[{path:'booking.test.js',line:3,symbol:'refund'},{path:'booking.test.js',line:6,symbol:'capacity'}],proofs:proofs(e,receipt)});}
 const missing=f.run(['save',...task.controllerArgs],data);assert.equal(missing.status,1);assert.match(missing.stderr,/matching killed mutation/);
 const original=readFileSync(join(f.project,'src/behavior.js'));
 for(const r of data.results)for(const proof of r.proofs){const entry=task.entries.find(e=>e.id===r.id),record=f.ok(['mutate',...task.controllerArgs,...runnerArgs],mutationRequest(entry,receipt,proof.obligation));assert.equal(record.outcome,'killed');proof.mutation=record.id;}
 assert.deepEqual(readFileSync(join(f.project,'src/behavior.js')),original);assert.equal(f.git('status','--porcelain','--untracked-files=no'),'');
 assert.equal(f.ok(['observe',...task.controllerArgs,...runnerArgs]).conflictingCases,0);
 const next=f.ok(['save',...task.controllerArgs],data);f.ok(['save',...next.controllerArgs],review(next));
 const before=readFileSync(join(f.dir('mutations'),'batches/B0001.json'));
 assert.equal(f.ok(['status',...task.controllerArgs]).counts.verified,1);f.ok(['rebuild',...task.controllerArgs]);
 assert.deepEqual(readFileSync(join(f.dir('mutations'),'batches/B0001.json')),before);
 assert.match(readFileSync(join(f.dir('mutations'),'mutations.md'),'utf8'),/Comprobaciones por mutación/);
 assert.match(readFileSync(join(f.dir('mutations'),'batches/B0001.md'),'utf8'),/Mutación detectada/);
});
test('a surviving mutation is retained separately and cannot establish verification or drift',t=>{
 const f=fixture(t),task=f.ok(['audit','--id','survivor']),receipt=f.ok(['observe',...task.controllerArgs,...runnerArgs]),entry=task.entries[0];
 // Break capacity but cite the refund assertion: both mutation runs still pass that assertion.
 const record=f.ok(['mutate',...task.controllerArgs,...runnerArgs],mutationRequest(entry,receipt,'refund',{line:2}));
 assert.equal(record.outcome,'survived');assert.equal(f.ok(['observe',...task.controllerArgs,...runnerArgs]).conflictingCases,0);
 const data=review(task),r=data.results[0];r.status='verified';r.risk='-';r.outcome='pass';r.reasonCode=null;r.codeRefs=[{path:'src/behavior.js',line:2,symbol:'capacity'}];r.checkRefs=[{path:'booking.test.js',line:3,symbol:'refund'},{path:'booking.test.js',line:6,symbol:'capacity'}];r.proofs=proofs(entry,receipt).map(proof=>({...proof,mutation:record.id}));
 const rejected=f.run(['save',...task.controllerArgs],data);assert.equal(rejected.status,1);assert.match(rejected.stderr,/matching killed mutation/);
 const unresolved=review(task);unresolved.results[0].reasonCode='mutation_survived';f.ok(['save',...task.controllerArgs],unresolved);
 assert.equal(f.ok(['status',...task.controllerArgs]).counts.confirmed_drift,0);
});
test('static audits reject mutations before running a test',t=>{
 const f=fixture(t),task=f.ok(['audit','--id','static-mutation','--mode','static']);
 const result=f.run(['mutate',...task.controllerArgs,...runnerArgs],{});assert.equal(result.status,1);assert.match(result.stderr,/Static-only/);
 assert.equal(existsSync(join(f.dir('static-mutation'),'mutations')),false);
});
test('surface review is explicit, scoped and preserves previous mapping records',t=>{
 const f=fixture(t),task=f.ok(['audit','--id','surfaces','--spec','booking']);assert.equal(task.surfaceCandidates.length,1);mapSurface(f,task,'uncertain');let status=f.ok(['status',...task.controllerArgs]);assert.equal(status.uncertainSurfaces,1);mapSurface(f,task);status=f.ok(['status',...task.controllerArgs]);assert.equal(status.reviewedSurfaces,1);assert.equal(status.uncertainSurfaces,0);assert.equal(readdirSync(join(f.dir('specs/booking/surfaces'),'surface-reviews')).length,2);
 const bad=f.run(['surfaces',...task.controllerArgs],{runToken:task.runToken,mappings:[{surfaceId:'unknown',status:'mapped',entryIds:[task.entries[0].id],explanation:'Unsupported'}]});assert.equal(bad.status,1);
});
test('failed observations record a structured diagnostic without manufacturing execution evidence',t=>{
 const f=fixture(t),task=f.ok(['audit','--id','failed']);writeFileSync(join(f.project,'node_modules/vitest/vitest.mjs'),'process.exit(2);');const failed=f.run(['observe',...task.controllerArgs,'--runner','vitest','--project','package.json','--target','booking.test.js']);assert.equal(failed.status,1);const files=readdirSync(join(f.dir('failed'),'attempts'));const attempt=JSON.parse(readFileSync(join(f.dir('failed'),'attempts',files[0]),'utf8')).data;assert.equal(attempt.reasonCode,'environment_failure');assert.equal(attempt.exitCode,2);assert.equal(f.ok(['status',...task.controllerArgs]).testExecutions,0);
});
test('comparison distinguishes new passing evidence from missing evidence and changed requirements',t=>{
 const f=fixture(t);writeFileSync(join(f.project,'src/behavior.js'),'export const refund = () => false;\nexport const capacity = () => true;\n');f.git('add','.');f.git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','Broken refund');conclusive(f,'before',true);
 writeFileSync(join(f.project,'src/behavior.js'),'export const refund = () => true;\nexport const capacity = () => true;\n');f.git('add','.');f.git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','Correct refund');conclusive(f,'after');
 const original=readFileSync(join(f.dir('before'),'batches/B0001.json'));f.ok(['compare','--id','improved','--before','before','--after','after']);let report=JSON.parse(readFileSync(join(f.dir('comparisons/improved'),'comparison.json'),'utf8')).data;assert.ok(report.rows.every(r=>r.classification==='new_passing_evidence'));
 completeUnresolved(f,'unknown');f.ok(['compare','--id','unknown-comparison','--before','before','--after','unknown']);report=JSON.parse(readFileSync(join(f.dir('comparisons/unknown-comparison'),'comparison.json'),'utf8')).data;assert.ok(report.rows.every(r=>r.classification==='not_reconfirmed'));
 writeFileSync(join(f.project,'openspec/specs/booking/spec.md'),f.spec.replace('refund the payment','refund the full payment'));f.git('add','.');f.git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','Changed requirement');completeUnresolved(f,'changed');f.ok(['compare','--id','changed-comparison','--before','before','--after','changed']);report=JSON.parse(readFileSync(join(f.dir('comparisons/changed-comparison'),'comparison.json'),'utf8')).data;assert.ok(report.rows.every(r=>r.classification==='changed_requirement'));assert.deepEqual(readFileSync(join(f.dir('before'),'batches/B0001.json')),original);
 assert.equal(f.run(['compare','--id','traversal','--before','../outside','--after','after']).status,1);
});
test('decisions and task exports preserve original conclusions after the project revision changes',t=>{
 const f=fixture(t);completeUnresolved(f,'review');const p=f.plan('review'),file=join(f.dir('review'),'batches/B0001.json'),before=readFileSync(file);
 f.git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','--allow-empty','-qm','Later revision');
 writeFileSync(join(f.project,'src/behavior.js'),'Preserve newer uncommitted developer work.');
 f.ok(['decide','--id','review'],{runToken:p.runToken,target:'E00001',decision:'clarification',rationale:'Product clarified the cancellation window.',owner:'Product owner',action:'Agree the updated rule in a separate change.'});f.ok(['decide','--id','review'],{runToken:p.runToken,target:'E00001',decision:'false_positive',rationale:'A reviewer challenged this interpretation.'});assert.equal(readdirSync(join(f.dir('review'),'decisions')).length,2);
 assert.match(readFileSync(join(f.dir('review'),'decisions.md'),'utf8'),/Product clarified/);assert.deepEqual(readFileSync(file),before);const exported=f.ok(['export-actions','--id','review']);assert.equal(exported.count,2);assert.ok(existsSync(join(f.dir('review'),'actions/E00001.md')));assert.equal(f.ok(['status','--id','review']).counts.insufficient_evidence,1);assert.equal(readFileSync(join(f.project,'src/behavior.js'),'utf8'),'Preserve newer uncommitted developer work.');
});

test('reviewers can add missed tracked public behavior without changing the saved plan',t=>{
 const f=fixture(t),task=f.ok(['audit','--id','added']);const before=readFileSync(join(f.dir('added'),'plan.json'));
 f.ok(['surfaces',...task.controllerArgs],{runToken:task.runToken,additions:[{id:'Smanual-01',path:'src/behavior.js',line:1,kind:'event'}],mappings:[{surfaceId:'Smanual-01',status:'uncertain',entryIds:[],explanation:'A reviewer identified behavior missed by the heuristic.'}]});
 const next=f.ok(['resume',...task.controllerArgs]);assert.ok(next.surfaceCandidates.some(s=>s.id==='Smanual-01'));assert.deepEqual(readFileSync(join(f.dir('added'),'plan.json')),before);
 const invalid=f.run(['surfaces',...task.controllerArgs],{runToken:task.runToken,additions:[{id:'Soutside',path:'../private.js',line:1,kind:'event'}],mappings:[]});assert.equal(invalid.status,1);
});
test('custom-language diagnostic reports require a prepared complete catalogue',t=>{
 const f=fixture(t,'fr'),template=f.ok(['language-template']);const missing=f.run(['doctor','--id','french']);assert.equal(missing.status,1);assert.match(missing.stderr,/No English fallback/);
 const messages=Object.fromEntries(Object.entries(template.messages).map(([id,value])=>[id,/^#+ /.test(value)?value.replace(/^(#+ )/,'$1FR '):'FR '+value]));
 const consoleOnly=f.ok(['doctor','--catalog','stdin'],{language:'fr',messages});assert.equal(consoleOnly.outputLanguage,'fr');assert.ok(consoleOnly.checks.every(c=>c.message.startsWith('FR ')));
 f.ok(['prepare-language','--area','diagnostics','--id','french'],{language:'fr',messages});const report=f.ok(['doctor','--id','french']);assert.equal(report.outputLanguage,'fr');assert.match(readFileSync(join(f.dir('diagnostics/french'),'report.md'),'utf8'),/^# FR Project readiness/);
});
test('format-1 v1.5.1 audits remain readable and comparable without rewriting their submissions',t=>{
 const f=fixture(t),old=join(f.root,'original-v151');
 const prefix='.github/skills/audit-openspec-drift/';const list=spawnSync('git',['ls-tree','-r','--name-only','v1.5.1','--',prefix],{encoding:'utf8'});assert.equal(list.status,0,list.stderr);
 for(const path of list.stdout.trim().split('\n')){const target=join(old,path.slice(prefix.length));mkdirSync(join(target,'..'),{recursive:true});const value=spawnSync('git',['show','v1.5.1:'+path],{maxBuffer:16*1024*1024});assert.equal(value.status,0);writeFileSync(target,value.stdout);}
 const command=(args,input)=>{const r=spawnSync(process.execPath,[join(old,'scripts/audit.mjs'),...args],{cwd:f.project,encoding:'utf8',input:input&&JSON.stringify(input),timeout:90000});assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout)};
 let task=command(['audit','--id','old']);while(task.action!=='complete'){const data=review(task);for(const r of data.results){delete r.obligations;delete r.reasonCode;}task=command(['save',...task.controllerArgs],data);}
 const file=join(f.dir('old'),'batches/B0001.json'),before=readFileSync(file);assert.equal(f.ok(['status','--id','old']).skillVersion,'1.5.1');f.ok(['rebuild','--id','old']);assert.deepEqual(readFileSync(file),before);
 completeUnresolved(f,'new');const result=f.ok(['compare','--id','old-new','--before','old','--after','new']);assert.equal(result.rows,2);assert.deepEqual(readFileSync(file),before);
});

test('baseline-sensitive operations coordinate across run IDs in the same repository',async t=>{
 const f=fixture(t),task=f.ok(['audit','--id','first']);
 const runner=join(f.project,'node_modules/vitest/vitest.mjs'),original=readFileSync(runner,'utf8');
 writeFileSync(runner,"import {writeFileSync as mark} from 'node:fs';mark('node_modules/observation-started','1');await new Promise(r=>setTimeout(r,1500));\n"+original);
 const child=spawn(process.execPath,[f.controller,'observe',...task.controllerArgs,'--runner','vitest','--project','package.json','--target','booking.test.js'],{cwd:f.project,stdio:['ignore','pipe','pipe']});
 let stderr='';child.stderr.on('data',data=>stderr+=data);const completion=new Promise(resolve=>child.on('close',resolve));
 const marker=join(f.project,'node_modules/observation-started');for(let n=0;n<200&&!existsSync(marker);n++)await new Promise(resolve=>setTimeout(resolve,20));
 assert.ok(existsSync(marker),'Observation must start before the competing request.');
 const blocked=f.run(['audit','--id','second']);assert.equal(blocked.status,1);assert.match(blocked.stderr,/Another process/);assert.equal(existsSync(join(f.dir('second'),'plan.json')),false);
 assert.equal(await completion,0,stderr);const retry=f.ok(['audit','--id','second']);assert.equal(retry.action,'review');assert.equal(f.git('status','--porcelain','--untracked-files=no'),'');
});
