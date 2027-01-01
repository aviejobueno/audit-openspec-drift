// A merged release PR starts main-branch CI at the same time as the tag job.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {validateCatalogue} from './update-versions.mjs';
const version=validateCatalogue(JSON.parse(readFileSync('releases.json','utf8'))).latest;
for(let attempt=0;attempt<30;attempt++){
 const exists=spawnSync('git',['show-ref','--verify','--quiet','refs/tags/'+version]);
 if(exists.status===0){console.log('Published tag available: '+version);process.exit(0);}
 const fetched=spawnSync('git',['fetch','--no-tags','origin','refs/tags/'+version+':refs/tags/'+version],{stdio:'ignore'});
 if(fetched.status===0){console.log('Published tag available: '+version);process.exit(0);}
 await new Promise(resolve=>setTimeout(resolve,10000));
}
throw Error('Release tag '+version+' was not published. Inspect the Tag merged release job; do not fabricate a tag.');
