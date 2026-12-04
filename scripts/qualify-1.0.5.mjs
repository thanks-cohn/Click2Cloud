import {spawn,execFileSync} from 'node:child_process';
import {createWriteStream} from 'node:fs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {platform,release} from 'node:os';
import {finished} from 'node:stream/promises';

const node=process.execPath,npm=platform()==='win32'?'npm.cmd':'npm';
const root=resolve(process.env.C2C_QUALIFICATION_EVIDENCE??'work/1.0.5-qualification');
const filter=process.argv.find(arg=>arg.startsWith('--case='))?.slice(7);
const repeat=Number(process.argv.find(arg=>arg.startsWith('--repeat='))?.slice(9)??1);
if(!Number.isSafeInteger(repeat)||repeat<1||repeat>10)throw Error('Choose 1–10 repetitions.');
const cases=[
 ['screenshot','fixture',node,['--test','tests/screenshot.test.mjs','tests/screenshot-manifest.test.mjs']],
 ['screenshots-ui','packaged-browser',node,['scripts/test-alpha1-onyx-browser.mjs'],{C2C_ALPHA_JOURNEY:'1'}],
 ['graft-surfaces','packaged-browser',node,['scripts/test-alpha1-onyx-browser.mjs'],{C2C_ALPHA_JOURNEY:'graft-surfaces'}],
 ['first-paint','packaged-browser',node,['scripts/test-alpha1-onyx-browser.mjs'],{C2C_ALPHA_JOURNEY:'first-paint'}],
 ['shelf-workflows','packaged-browser',node,['scripts/test-alpha1-onyx-browser.mjs']],
 ['loading','packaged-browser',node,['scripts/test-redown-loading-browser.mjs']],
 ['save-notices','packaged-browser',node,['scripts/test-console-save-notice-browser.mjs']],
 ['manifest-ui','packaged-browser',node,['scripts/test-screenshot-manifest-panel-browser.mjs']],
 ['history-url','packaged-browser',node,['scripts/test-screenshot-history-url-browser.mjs']],
 ['provider-contracts','fixture',node,['--test','tests/basic-auth.test.mjs','tests/basic-history-download.test.mjs','tests/basic-core.test.mjs','tests/basic-providers.test.mjs','tests/oauth-v3p1.test.mjs','tests/cloudflare-onboarding.test.mjs','tests/release-0327.test.mjs']],
 ['history-settings','fixture',node,['--test','tests/queue-history-v2.test.mjs','tests/redown-loading.test.mjs','tests/storage-full.test.mjs','tests/alpha1-build.test.mjs']],
 ['remotes-first-click','browser-dom-fixture',node,['scripts/test-remotes-first-click-browser.mjs']],
 ['api-docs','fixture',npm,['run','check:api-docs']],
 ['installed-shelf','installed-chrome',npm,['run','test:shelf:extension'],{C2C_HEADLESS:'1'}]
];
const selected=cases.filter(([name])=>!filter||name===filter);
if(!selected.length)throw Error('Unknown case. Choose '+cases.map(([name])=>name).join(', '));
const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const {BUILD_INFO:build}=await import('../dist/click2cloud/src/build-info.mjs');
if(build.revision!==revision||build.productVersion!=='1.0.5'||build.extensionVersion!=='3.35.5')
 throw Error('Build the checked-out ReDown 1.0.5 / Chrome 3.35.5 revision with npm run build:extension before qualification.');
await mkdir(root,{recursive:true});
const evidence={revision,build,seed:'redown-1.0.5-fixtures-v1',environment:{platform:platform(),release:release(),node:process.version},cases:[]};
for(const [name,kind,command,args,options] of selected){
 for(let iteration=1;iteration<=repeat;iteration++){
  const id=repeat>1?name+'-'+iteration:name,directory=join(root,id),log=join(root,id+'.log');
  const env={...process.env,...options,C2C_ALPHA_EVIDENCE:directory,C2C_LOADING_EVIDENCE:directory,
   C2C_SHELF_EVIDENCE_DIR:directory,C2C_HISTORY_URL_EVIDENCE:directory};
  const stream=createWriteStream(log);
  const start=performance.now();
  const exit=await new Promise(resolve=>{
   const child=spawn(command,args,{env,stdio:['ignore','pipe','pipe'],shell:platform()==='win32'&&command===npm});
   child.stdout.pipe(stream,{end:false});
   child.stderr.pipe(stream,{end:false});
   child.on('error',error=>{stream.write(error.message+'\n');});
   child.on('close',(code,signal)=>{stream.end();resolve({code,signal});});
  });
  await finished(stream);
  const installed=kind==='installed-chrome'?JSON.parse(await readFile(join(directory,'real-shelf-receipt.json'),'utf8').catch(()=>'null')):null;
  const status=installed?.result??(exit.code===0?'PASS':'FAIL');
  evidence.cases.push({id,name,kind,iteration,command:[command,...args],expected:'PASS',status,
   actual:installed?.blocker??(exit.code===0?'Command completed':exit.signal??'Command returned '+exit.code),
   exitCode:exit.code,durationMs:Math.round(performance.now()-start),log:id+'.log'});
  console.log(id+' '+status);
  await writeFile(join(root,'journey-results.json'),JSON.stringify(evidence,null,2)+'\n');
 }
}
if(evidence.cases.some(result=>result.status==='FAIL'))process.exitCode=1;
