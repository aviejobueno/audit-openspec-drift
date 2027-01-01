import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { captureMutation, checkMutationProof, mutationOutcome, requiresMutation } from '../.github/skills/audit-openspec-drift/scripts/mutations.mjs';
import { behaviorState, recordExecution } from '../.github/skills/audit-openspec-drift/scripts/behavior.mjs';

const sha = value => createHash('sha256').update(value).digest('hex');
function fixture(t) {
  const project = realpathSync.native(mkdtempSync(join(tmpdir(), 'mutation proof ')));
  t.after(() => rmSync(project, {recursive:true,force:true}));
  const sources = {'product.js':'export const permitted = owner === actor;\n','access.test.js':"test('access', () => {\n  expect(actual).toBe(true);\n});\n",'package.json':'{}'};
  for (const [path, content] of Object.entries(sources)) writeFileSync(join(project,path),content);
  const entry = {id:'scenario',effectLines:[10]};
  const plan = {project,skillVersion:'1.6.1',mutationSchema:1,runToken:'run',batches:[{entries:[entry]}],gitProtection:{head:'committed',files:Object.entries(sources).map(([path,content])=>({path,hash:sha(content)}))}};
  const options = {runner:'vitest',project:'package.json',target:'access.test.js'};
  const original = {id:'original',runToken:plan.runToken,...options,sourceHash:sha(sources['access.test.js']),cases:[{test:'access',outcome:'pass',assertions:[2],failureLine:null}]};
  const request = {entry:entry.id,obligation:'ownership',effectLine:10,execution:original.id,test:'access',assertion:2,path:'product.js',line:1,condition:'owner === actor',reason:'Invert ownership to violate the access rule.',supportPaths:[]};
  const execute = snapshot => ({...original,id:randomUUID(),cases:[{test:'access',outcome:readFileSync(join(snapshot.project,'product.js'),'utf8').includes('!(')?'fail':'pass',assertions:[2],failureLine:readFileSync(join(snapshot.project,'product.js'),'utf8').includes('!(')?2:null}]});
  const capture = (run=execute, input=request) => captureMutation(plan, project, input, options, original, run);
  return {project,sources,entry,plan,options,original,request,execute,capture};
}

test('mutation uses four independent copies, negates only production and removes every copy', t => {
  const f=fixture(t), roots=[];
  const record=f.capture(snapshot=>{
    roots.push(snapshot.project);
    assert.notEqual(snapshot.project,f.project);
    assert.equal(readFileSync(join(snapshot.project,'access.test.js'),'utf8'),f.sources['access.test.js']);
    assert.equal(existsSync(join(snapshot.project,'previous-stage')),false);
    writeFileSync(join(snapshot.project,'previous-stage'),'scratch');
    return f.execute(snapshot);
  });
  assert.equal(record.outcome,'killed');assert.equal(new Set(roots).size,4);
  assert.ok(roots.every(root=>!existsSync(root)));
  assert.equal(record.replacement,'!(owner === actor)');
  assert.equal(readFileSync(join(f.project,'product.js'),'utf8'),f.sources['product.js']);
  const proof={execution:f.original.id,test:'access',assertion:2,effectLine:10,obligation:'ownership',mutation:record.id};
  const result={id:f.entry.id,status:'verified',codeRefs:[{path:'product.js',line:1}]};
  const records=new Map([[record.id,record]]);
  checkMutationProof(f.plan,result,f.entry,proof,f.original,records);
  for(const changed of [{entry:'other'},{obligation:'other'},{test:'other'},{execution:'other'},{assertion:3},{baseline:'other'},{sourceHash:'other'}])
    assert.throws(()=>checkMutationProof(f.plan,result,f.entry,proof,f.original,new Map([[record.id,{...record,...changed}]])),/matching killed mutation/);
  assert.throws(()=>checkMutationProof(f.plan,result,f.entry,{...proof,mutation:undefined},f.original,records),/matching killed mutation/);
  const state=behaviorState();recordExecution(state,f.original);
  state.mutations.set(record.id,record);assert.equal(state.conflicts.size,0);assert.equal(state.receipts.size,1);
});

test('survivors, wrong assertions, baseline failures and setup failures cannot establish verification', t => {
  const f=fixture(t);
  assert.equal(f.capture(()=>({...f.original,id:randomUUID()})).outcome,'survived');
  const wrong=f.capture(snapshot=>{const receipt=f.execute(snapshot);if(receipt.cases[0].outcome==='fail')receipt.cases[0].failureLine=3;return receipt;});
  assert.equal(wrong.outcome,'inconclusive');
  let count=0;
  const unstable=f.capture(snapshot=>{const receipt=f.execute(snapshot);if(++count===4)receipt.cases[0]={test:'access',outcome:'fail',assertions:[2],failureLine:2};return receipt;});
  assert.equal(unstable.outcome,'inconclusive');
  const setup=f.capture(()=>{throw Object.assign(Error('setup failed'),{reasonCode:'environment_failure'});});
  assert.equal(setup.outcome,'inconclusive');assert.equal(setup.diagnostic,'environment_failure');
  const detected=f.capture();detected.second.id=detected.first.id;assert.equal(mutationOutcome(detected),'inconclusive');
});

test('snapshot writes, test mutations, source mismatches and path escapes are rejected', t => {
  const f=fixture(t);
  for(const changed of [{path:'access.test.js'},{path:'../product.js'},{condition:'missing'},{condition:'owner === actor; throw Error()'},{line:99},{supportPaths:['product.js']},{execution:'missing'}]) {
    const request={...f.request,...changed};
    assert.throws(()=>captureMutation(f.plan,f.project,request,f.options,changed.execution?undefined:f.original,f.execute));
  }
  const changed=f.capture(snapshot=>{const receipt=f.execute(snapshot);writeFileSync(join(snapshot.project,'access.test.js'),'changed');return receipt;});
  assert.equal(changed.outcome,'inconclusive');
  assert.equal(readFileSync(join(f.project,'access.test.js'),'utf8'),f.sources['access.test.js']);
  writeFileSync(join(f.project,'product.js'),'later edit');assert.throws(()=>f.capture(),/baseline/);
});

test('support dependencies are copied as independent files and external links are refused', t => {
  const f=fixture(t);mkdirSync(join(f.project,'node_modules'));writeFileSync(join(f.project,'node_modules','dependency.js'),'original');
  const record=f.capture(snapshot=>{writeFileSync(join(snapshot.project,'node_modules','dependency.js'),'changed copy');assert.equal(readFileSync(join(f.project,'node_modules','dependency.js'),'utf8'),'original');return f.execute(snapshot);},{...f.request,supportPaths:['node_modules']});
  assert.equal(record.outcome,'killed');
  if(process.platform!=='win32'){
    symlinkSync('dependency.js',join(f.project,'node_modules','internal.js'));
    const internal=f.capture(snapshot=>{
      writeFileSync(join(snapshot.project,'node_modules','internal.js'),'changed through internal link');
      assert.equal(readFileSync(join(f.project,'node_modules','dependency.js'),'utf8'),'original');
      return f.execute(snapshot);
    },{...f.request,supportPaths:['node_modules']});
    assert.equal(internal.outcome,'killed');
    const external=fixture(t);
    symlinkSync(join(external.project,'product.js'),join(f.project,'node_modules','linked.js'));
    assert.equal(lstatSync(join(f.project,'node_modules','linked.js')).isSymbolicLink(),true);
    assert.equal(f.capture(undefined,{...f.request,supportPaths:['node_modules']}).outcome,'inconclusive');
  }
});

test('new releases require mutations while historical plans keep their recorded evidence rules',()=>{
  assert.equal(requiresMutation({skillVersion:'1.6.0'}),false);
  assert.equal(requiresMutation({skillVersion:'1.5.1'}),false);
  for(const skillVersion of ['1.6.1','1.6.2','1.7.0','2.0.0'])assert.equal(requiresMutation({skillVersion}),true);
});
