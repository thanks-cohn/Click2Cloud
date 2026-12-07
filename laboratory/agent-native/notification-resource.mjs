// Opt-in bounded resource qualification against two exact, clean builds.
import assert from 'node:assert/strict';
import {execFile, execFileSync} from 'node:child_process';
import {createHash, randomUUID} from 'node:crypto';
import {mkdtemp, readFile, readdir, rm, statfs, writeFile} from 'node:fs/promises';
import {availableParallelism, arch, cpus, platform, release, tmpdir} from 'node:os';
import {join, relative, resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseArgs, promisify} from 'node:util';
import {distribution, measureAlternating, pairedOverhead} from '../../scripts/performance-utils.mjs';

const BASELINE='497b6669ea1571702d39ef8dcb5ad0019719233b';
const script=fileURLToPath(import.meta.url);
const fixture='tests/fixtures/images/picture.png';
const workloads=['idle','local-on','local-off','local-debug-off','held-result','rejected-result','mixed-route','stalled-renderer','chromium-console'];
const hash=value=>createHash('sha256').update(value).digest('hex');
const load=(root,path)=>import(pathToFileURL(join(root,path)).href);
const withoutP99=({p99,...rest})=>rest.samples>=100?{...rest,p99}:rest;
const roundDistribution=values=>values.length?withoutP99(distribution(values)):null;

async function packageIdentity(root,expected){
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
  assert.match(expected,/^[a-f0-9]{40}$/);
  assert.equal(git('rev-parse','HEAD'),expected);
  assert.equal(git('status','--porcelain','-uall'),'','use an exact clean worktree');
  const directory=join(root,'dist/click2cloud');
  const {BUILD_INFO:build}=await load(root,'dist/click2cloud/src/build-info.mjs');
  const product=JSON.parse(git('show',expected+':package.json'));
  const manifest=JSON.parse(git('show',expected+':extension/manifest.json'));
  assert.deepEqual([build.revision,build.productVersion,build.extensionVersion,build.releaseStage],
    [expected,product.version,manifest.version,'Alpha 1']);
  const members=(await readdir(directory,{recursive:true,withFileTypes:true}))
    .filter(entry=>entry.isFile()).map(entry=>relative(directory,join(entry.parentPath,entry.name)).replaceAll('\\','/')).sort();
  const digest=createHash('sha256'),sourceDigest=createHash('sha256');
  let bytes=0;
  for(const name of members){
    const data=await readFile(join(directory,name));
    bytes+=data.length;
    digest.update(name+'\0').update(Buffer.from(hash(data),'hex'));
    if(!['src/build-info.mjs','manifest.json','api-tools.json'].includes(name))sourceDigest.update(name).update(data);
  }
  assert.equal(build.sourceDigest,sourceDigest.digest('hex'));
  return {build,packageTreeSha256:digest.digest('hex'),packageMembers:members.length,packageBytes:bytes,
    fixtureSha256:hash(await readFile(join(root,fixture)))};
}

async function trial({root,workload,observer,count,cycles,idleMs,intervalMs}){
  const [{createScreenshotCapture},{createScreenshotRules},{createVisualFeedbackPreference,visualFeedbackKey},{createClosedShelfSaveNotice}]=await Promise.all([
    load(root,'src/screenshot/capture.mjs'),load(root,'src/screenshot/rules.mjs'),
    load(root,'src/aesthetic/visual-feedback.mjs'),load(root,'src/chrome/save-notice.mjs')]);
  const png=await readFile(join(root,fixture));
  const directory=await mkdtemp(join(tmpdir(),'redown-resource-'));
  const rows=new Map(),files=new Map(),settings={},subscribers=new Set(),issued=new Map();
  const operations=[],samples=[],presentationLatencyMs=[],codes={};
  const event=()=>{
    const listeners=new Set();
    return {listeners,addListener:fn=>listeners.add(fn),removeListener:fn=>listeners.delete(fn)};
  };
  const tab={id:8,windowId:1,url:'https://fixture.example/resource'};
  const storage={local:{async get(key){return {[key]:structuredClone(settings[key])};},async set(values){
    Object.assign(settings,structuredClone(values));
    const changes=Object.fromEntries(Object.entries(values).map(([key,newValue])=>[key,{newValue}]));
    for(const listener of subscribers)listener(changes,'local');
  }},onChanged:{addListener:listener=>subscribers.add(listener)}};
  const rules=createScreenshotRules({storage:storage.local,authorizeTarget:async target=>{
    assert(['local','cloudflare'].includes(target.provider));
    return target;
  }});
  const mixed=workload==='mixed-route';
  const localTarget={provider:'local'};
  const targets=mixed?[localTarget,(await load(root,'tests/fixtures/screenshot-worker.mjs')).fixtureTarget]:[localTarget];
  if(mixed)await rules.change('save',{name:'Mixed resource fixture',websites:[],destinations:targets});
  else await rules.change('select-default',{target:localTarget,expectedRepresentative:null});
  const preference=createVisualFeedbackPreference(storage);
  await preference.ready;
  await preference.update(value=>({...value,notificationMaster:workload!=='local-off',debugPopupChoice:workload!=='local-debug-off'}));
  let renders=0,stops=0,running=0,peakRunning=0,required=0,reportsInPair=0,releaseHeld,seenPair,requiresReadback=0;
  let renderOffers=0,verifiedFiles=0,releaseRenderer;
  const stalledRenderer=workload==='stalled-renderer'?new Promise(resolve=>{releaseRenderer=resolve;}):null;
  const chrome={
    runtime:{async sendMessage(message){
      if(message.stop){stops++;return false;}
      renderOffers++;
      if(stalledRenderer)return stalledRenderer;
      renders++;
      if(issued.has(message.id))presentationLatencyMs.push(performance.now()-issued.get(message.id));
      return true;
    }},
    windows:{async getLastFocused(){return {id:1,type:'normal',focused:true};},onFocusChanged:event()},
    tabs:{async query(){return [tab];},onActivated:event(),onUpdated:event(),onRemoved:event(),onReplaced:event(),
      async captureVisibleTab(){return 'data:image/png;base64,'+png.toString('base64');}},
    webNavigation:{async getFrame(){return {documentId:'fixture-doc',url:tab.url,documentLifecycle:'active'};},onCommitted:event(),onHistoryStateUpdated:event()}
  };
  const presenter=createClosedShelfSaveNotice({chrome,preferences:preference,isClosed:async()=>false,
    observe:code=>{codes[code]=(codes[code]??0)+1;}});
  let hold;
  function report(job){
    required++;
    const id=job.plan.operationId;
    issued.set(id,performance.now());
    presenter.saved(mixed?'cloudflare':'local',id);
    if(workload==='rejected-result')return Promise.reject(Error('controlled result recipient failure'));
    if(workload==='held-result'&&reportsInPair<2){
      if(++reportsInPair===2)seenPair();
      return hold;
    }
  }
  const runner=createScreenshotCapture({chrome,rules,notify:report,reportResult:report,
    retryCache:{async store(){},async remove(){}},
    uploader:{async connections(){return targets.map(target=>({target}));},
      bind:plan=>plan.outputs.map(({target})=>({target})),
      async deliver({output,image,operationId}){
      peakRunning=Math.max(peakRunning,++running);
      try{
        const destination=join(directory,output.outputId+'.png');
        await writeFile(destination,Buffer.from(await image.arrayBuffer()),{flag:'wx'});
        if(!files.has(operationId))files.set(operationId,new Map());
        files.get(operationId).set(output.outputId,destination);
        return {outputId:output.outputId,state:'confirmed'};
      }finally{running--;}
    }},
    record:row=>rows.set(row.plan.operationId,structuredClone(row))});
  const cpu=process.cpuUsage();
  const started=performance.now();
  const sample=phase=>samples.push({atMs:performance.now()-started,phase,...process.memoryUsage()});
  sample('before');
  const sampler=observer?setInterval(()=>sample('interval'),intervalMs):undefined;
  let exitFailure;
  async function capture(cycle){
    const began=performance.now();
    const result=await runner.start('screenshot.capture.alt-q',tab);
    operations.push({cycle,state:result.state,code:result.code,terminalAndReleaseMs:performance.now()-began});
    if(result.state==='confirmed')requiresReadback++;
    return result;
  }
  try{
    for(let cycle=0;cycle<cycles;cycle++){
      if(workload==='held-result'){
        reportsInPair=0;
        hold=new Promise(resolve=>{releaseHeld=resolve;});
        const pairReached=new Promise(resolve=>{seenPair=resolve;});
        const pair=[capture(cycle),capture(cycle)];
        try{await pairReached;await capture(cycle);}
        finally{releaseHeld();await Promise.all(pair);}
      }else if(workload!=='idle'){
        for(let index=0;index<count;index+=2){
          const pair=[capture(cycle)];
          if(index+1<count)pair.push(capture(cycle));
          await Promise.all(pair);
        }
      }
      sample('batch-ended');
      await delay(idleMs);
      sample('idle-ended');
    }
    assert.equal(files.size,requiresReadback);
    assert.equal(required,files.size);
    for(const [id,outputs] of files){
      const receipt=rows.get(id);
      assert.equal(receipt?.state,'confirmed');
      assert.equal(receipt.captured.sha256,hash(png));
      assert.equal(outputs.size,targets.length);
      assert.deepEqual(receipt.plan.outputs.map(({target})=>target.provider).sort(),targets.map(target=>target.provider).sort());
      for(const output of receipt.outputs){
        assert.equal(output.state,'confirmed');
        assert.deepEqual(await readFile(outputs.get(output.outputId)),png);
        verifiedFiles++;
      }
    }
    if(workload==='local-off'||workload==='idle'||stalledRenderer)assert.equal(renders,0);
    if(stalledRenderer)assert.ok(renderOffers>0);
    await preference.update(value=>({...value,notificationMaster:false}));
    releaseRenderer?.(false);
    await delay(0);
    assert.equal(chrome.tabs.onActivated.listeners.size,0);
  }catch(error){exitFailure=error.message;}
  finally{
    clearInterval(sampler);
    releaseRenderer?.(false);
    await rm(directory,{recursive:true,force:true});
  }
  sample('teardown');
  const wallMs=performance.now()-started;
  const cpuUs=process.cpuUsage(cpu);
  const completed=operations.filter(operation=>operation.state==='confirmed');
  const disk=await statfs(tmpdir()).catch(()=>null);
  return {status:exitFailure?'FAIL':'MEASURED',error:exitFailure,pid:process.pid,
    processStartedAtUnixMs:performance.timeOrigin,wallMs,cpuUserUs:cpuUs.user,cpuSystemUs:cpuUs.system,
    cpuPercentOneCore:(cpuUs.user+cpuUs.system)/wallMs/10,
    cpuPercentAvailableCores:(cpuUs.user+cpuUs.system)/wallMs/10/availableParallelism(),
    throughputOpsPerSecond:completed.length*1000/wallMs,
    operations,completed:completed.length,terminalAndReleaseMs:roundDistribution(completed.map(item=>item.terminalAndReleaseMs)),
    independentReadbacks:verifiedFiles,fixtureBytesPerImage:png.length,cumulativeFixtureBytes:verifiedFiles*png.length,
    peakRssBytes:Math.max(...samples.map(sample=>sample.rss)),heapRetainedBytes:samples.at(-1).heapUsed,
    samples,sampledIntervals:samples.filter(sample=>sample.phase==='interval').length,
    presentation:{renderOffers,renders,stops,codes,latencyMs:presentationLatencyMs},requiredResults:required,peakFixtureWriterTasks:peakRunning,
    diskAvailableBytes:disk?disk.bavail*disk.bsize:null,tabListenersAfter:chrome.tabs.onActivated.listeners.size};
}

const {positionals,values}=parseArgs({allowPositionals:true,options:{
  'baseline-revision':{type:'string',default:BASELINE},'candidate-revision':{type:'string'},out:{type:'string'},
  workload:{type:'string',default:'local-on'},trials:{type:'string',default:'4'},warmup:{type:'string',default:'1'},
  count:{type:'string',default:'8'},cycles:{type:'string',default:'2'},'idle-ms':{type:'string',default:'180'},
  'interval-ms':{type:'string',default:'25'},'timeout-ms':{type:'string',default:'12000'}
}});
if(positionals[0]==='trial'){
  const input=JSON.parse(positionals[1]);
  const result=input.workload==='chromium-console'?
    await (await import('./notification-browser-sample.mjs')).sampleConsoleBrowser(input):await trial(input);
  console.log(JSON.stringify({...result,cpuPercentOneCore:(result.cpuUserUs+result.cpuSystemUs)/result.wallMs/10,
    cpuPercentAvailableCores:(result.cpuUserUs+result.cpuSystemUs)/result.wallMs/10/availableParallelism()}));
}else{
  const [baselineArg,candidateArg]=positionals;
  assert(positionals.length===2&&values.out&&values['candidate-revision'],
    'Usage: node laboratory/agent-native/notification-resource.mjs BASELINE CANDIDATE --candidate-revision SHA --out NEW.json');
  const bounded=(key,min,max)=>{
    const number=Number(values[key]);
    assert(Number.isInteger(number)&&number>=min&&number<=max,`${key} must be an integer ${min}–${max}`);
    return number;
  };
  const options={trials:bounded('trials',2,20),warmup:bounded('warmup',0,3),
    count:bounded('count',1,64),cycles:bounded('cycles',1,6),idleMs:bounded('idle-ms',150,2000),
    intervalMs:bounded('interval-ms',20,1000),timeoutMs:bounded('timeout-ms',1000,30000),workload:values.workload};
  assert(workloads.includes(options.workload),workloads.join(', '));
  const chromiumConsole=options.workload==='chromium-console';
  if(chromiumConsole)assert(options.count<=24&&options.cycles<=4,'Chromium workload supports at most 24 notices and four cycles');
  const [baseline,candidate]=[resolve(baselineArg),resolve(candidateArg)];
  const [baselineBuild,candidateBuild]=await Promise.all([
    packageIdentity(baseline,values['baseline-revision']),packageIdentity(candidate,values['candidate-revision'])]);
  assert.equal(baselineBuild.fixtureSha256,candidateBuild.fixtureSha256);
  const variants={baselineObserverOff:{root:baseline,observer:false},baselineObserverOn:{root:baseline,observer:true},
    candidateObserverOff:{root:candidate,observer:false},candidateObserverOn:{root:candidate,observer:true}};
  const raw=[];
  const elapsed=await measureAlternating({samples:options.trials,warmup:options.warmup,variants,async execute(variant,iteration,key){
    try{
      const {stdout}=await promisify(execFile)(process.execPath,[script,'trial',JSON.stringify({...options,...variant})],
        {timeout:options.timeoutMs,maxBuffer:2_000_000,windowsHide:true});
      const sample=JSON.parse(stdout);
      raw.push({key,iteration,...sample});
    }catch(error){raw.push({key,iteration,status:'ERROR',code:error.code??null,signal:error.signal??null,error:error.message.split('\n')[0]});}
  }});
  const samples=Object.fromEntries(Object.keys(variants).map(key=>[key,raw.filter(row=>row.key===key&&row.iteration>=0)]));
  const expected=key=>options.workload==='idle'?0:options.workload==='held-result'?
    options.cycles*(key.startsWith('baseline')&&values['baseline-revision']===BASELINE?2:3):options.count*options.cycles;
  const complete=raw.every(sample=>sample.status==='MEASURED'&&sample.completed===expected(sample.key));
  const metrics=['wallMs','cpuUserUs','cpuSystemUs','cpuPercentOneCore','cpuPercentAvailableCores',
    'throughputOpsPerSecond','peakRssBytes','heapRetainedBytes'];
  const summary=Object.fromEntries(metrics.map(metric=>{
    const recorded=Object.fromEntries(Object.entries(samples).map(([key,rows])=>[key,rows.map(row=>row[metric])]));
    const valid=Object.values(recorded).flat().every(Number.isFinite);
    return [metric,{distribution:valid?Object.fromEntries(Object.entries(recorded).map(([key,series])=>[key,roundDistribution(series)])):null,
      pairedAgainstBaselineObserverOff:valid&&options.workload!=='held-result'?
        Object.fromEntries(Object.entries(pairedOverhead(recorded,'baselineObserverOff')).map(([key,data])=>[key,withoutP99(data)])):null}];
  }));
  const report={schemaVersion:1,kind:'redown.notification-resource',runId:randomUUID(),recordedAt:new Date().toISOString(),
    platform:{platform:platform(),release:release(),arch:arch(),availableCores:availableParallelism(),osReportedCores:cpus().length,
      cpuModel:cpus()[0]?.model,node:process.version,browser:chromiumConsole?'Chromium HTTP page with controlled extension transport':'UNAVAILABLE: controlled Node-only Chrome ports'},
    status:complete?'MEASURED':'FAIL',resourceGate:'INCONCLUSIVE',options,workloadSha256:hash(JSON.stringify(options)),
    baseline:baselineBuild,candidate:candidateBuild,method:{trials:'rotating order, fresh child process per trial; warmup rows retained',
      cpu:'process.cpuUsage user/system, microseconds; percentage normalized to one and available cores',
      latency:'monotonic milliseconds; capture start to fulfilled authoritative result after slot release, excludes fixture readback',
      memory:'process.memoryUsage bytes, sampled child RSS and V8 heap, external and ArrayBuffer; no GC forced',
      observer:'on adds interval sampling; all trials sample at phase boundaries, with raw timestamps',
      limits:'one fixture PNG per completed operation, no real account writes; disk readbacks are reopened and temporary files removed'},
    ...(chromiumConsole?{chromiumMethod:{cpu:'CDP cumulative seconds per PID plus process identity; never aggregate without matched samples',
      memory:'Linux sampled RSS/PSS per exposed Chrome PID and /proc start identity, sparse if a process disappears',
      renderer:'CDP page JS heap, DOM nodes, JS listeners, layout and task time; HTTP fixture, no extension worker',
      latency:'monotonic submission to visible locator check, includes synthetic messaging and driver overhead'}}:{}),
    units:{wall:'ms',cpu:'us',rss:'bytes',heap:'bytes',rate:'ops/s',cpuUtilization:'percent'},
    elapsedIncludingChildStartupMs:Object.fromEntries(Object.entries(elapsed).map(([key,data])=>[key,withoutP99(data)])),
    summary,...(chromiumConsole?{browserPresentationLatencyMs:Object.fromEntries(Object.entries(samples).map(([key,rows])=>
      [key,roundDistribution(rows.flatMap(row=>row.consolePresentation?.latenciesMs??[]))]))}:{}),
    raw,unavailable:chromiumConsole?['installed extension worker and native notification','physical Windows and installed update',
      'actual operational bytes for renderer-only workload','Windows per-process RAM from this CDP adapter']:['browser process tree, PSS and GPU','actual browser renderer/extension worker heaps',
      'physical Windows and installed update','browser mounted elements and decode costs for these Node workloads']};
  await writeFile(resolve(values.out),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify({status:report.status,resourceGate:report.resourceGate,runId:report.runId,out:resolve(values.out)}));
  if(!complete)process.exitCode=1;
}
