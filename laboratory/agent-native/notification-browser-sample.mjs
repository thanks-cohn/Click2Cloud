// Packaged console notice on a disposable loopback page, using the existing Chrome claim fixture pattern.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

async function linuxMemory(pid){
  if(process.platform!=='linux')return null;
  try{
    const [stat,status,rollup]=await Promise.all(['/stat','/status','/smaps_rollup'].map(suffix=>
      readFile('/proc/'+pid+suffix,'utf8').catch(()=>'')));
    const start=stat.slice(stat.lastIndexOf(')')+2).split(' ')[19]??null;
    const bytes=(source,key)=>{
      const raw=source.match(new RegExp('^'+key+':\\s+(\\d+) kB','m'));
      return raw?Number(raw[1])*1024:null;
    };
    if(!start)return null;
    return {startTicks:start,rssBytes:bytes(status,'VmRSS'),pssBytes:bytes(rollup,'Pss')};
  }catch{return null;}
}

export async function sampleConsoleBrowser({root,observer,count,cycles,idleMs,intervalMs}){
  const load=path=>import(pathToFileURL(join(root,path)).href);
  const [{createVisualFeedbackPreference},{createClosedShelfSaveNotice}]=await Promise.all([
    load('src/aesthetic/visual-feedback.mjs'),load('src/chrome/save-notice.mjs')]);
  const pageSource='<title>ReDown console resource fixture</title><script src="/extension/console-save-notice.js"></script>';
  const packageFiles=new Map(await Promise.all([
    ['extension/console-save-notice.js','text/javascript'],
    ['extension/icons/redown-console-r.png','image/png'],
  ].map(async ([path,mime])=>['/'+path,{mime,content:await readFile(join(root,'dist/click2cloud',path))}])));
  const resourceRequests=[];
  const server=createServer((request,response)=>{
    if(request.url==='/'){
      response.writeHead(200,{'Content-Type':'text/html'}).end(pageSource);
      return;
    }
    const entry=packageFiles.get(request.url);
    if(!entry){response.writeHead(404).end();return;}
    resourceRequests.push({path:request.url,bytes:entry.content.length});
    response.writeHead(200,{'Content-Type':entry.mime}).end(entry.content);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser,timer,inFlight;
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.C2C_CHROME_EXECUTABLE??
      (process.platform==='linux'?'/usr/bin/chromium':undefined),
      ...(process.platform==='linux'?{}:{channel:'chrome'})});
    const page=await browser.newPage({viewport:{width:550,height:700},reducedMotion:'reduce'});
    const cdp=await browser.newBrowserCDPSession();
    const pageCDP=await page.context().newCDPSession(page);
    await pageCDP.send('Performance.enable');
    const sender={id:'fixture',tab:{id:21,windowId:31},frameId:0};
    let claimListener;
    await page.exposeFunction('fixtureClaim',message=>new Promise(resolve=>{
      claimListener?.(message,sender,resolve);
      if(!message.claim)resolve(undefined);
    }));
    await page.addInitScript(()=>{
      const attach=Element.prototype.attachShadow;
      Element.prototype.attachShadow=function(options){return attach.call(this,{...options,mode:'open'});};
      globalThis.chrome={runtime:{id:'fixture',getURL:path=>new URL(path,location.origin).href,
        sendMessage:message=>globalThis.fixtureClaim(message),onMessage:{addListener(listener){
          if(!globalThis.browserNoticeListeners)globalThis.browserNoticeListeners=[];
          globalThis.browserNoticeListeners.push(listener);
        }}}};
      globalThis.offerConsoleNotice=message=>new Promise(resolve=>{
        const results=globalThis.browserNoticeListeners.map(listener=>listener(message,{id:'fixture'},resolve));
        if(!results.includes(true))resolve(false);
      });
    });
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    const saved={};
    const preference=createVisualFeedbackPreference({local:{get:async key=>({[key]:saved[key]}),
      set:async changes=>Object.assign(saved,structuredClone(changes))}});
    await preference.ready;
    await preference.update(value=>({...value,notificationStyle:'classic'}));
    const diagnostics={};
    let offers=0,stops=0;
    const presenter=createClosedShelfSaveNotice({chrome:{runtime:{id:'fixture',getURL:path=>path,
      onMessage:{addListener:listener=>{claimListener=listener;}},async sendMessage(){return false;}},
      tabs:{async query(){return [sender.tab];},async sendMessage(_tab,message){
        if(message.stop)stops++;
        else offers++;
        return page.evaluate(message=>globalThis.offerConsoleNotice(message),message);
      }}},preferences:preference,isClosed:async()=>true,observe:code=>{diagnostics[code]=(diagnostics[code]??0)+1;}});
    const notice=page.getByRole('button',{name:'Dismiss save notification'});
    // This workload measures Classic saves. Since G12-A18 savedBatch is a
    // different expression with its own artwork and dismissal control.
    const offerClassic=id=>{
      const admission=presenter.offer({type:'verified-save',provider:'cloudflare',id,distinct:true});
      return admission.completion??admission;
    };
    const samples=[],latencies=[],started=performance.now(),cpu=process.cpuUsage();
    async function sample(phase){
      const atMs=performance.now()-started,driverMemory=process.memoryUsage();
      const [{processInfo},pageMetrics]=await Promise.all([
        cdp.send('SystemInfo.getProcessInfo'),pageCDP.send('Performance.getMetrics')]);
      const processes=await Promise.all(processInfo.slice(0,32).map(async({id,type,cpuTime})=>
        ({id,type,cpuSeconds:cpuTime,memory:await linuxMemory(id)})));
      samples.push({atMs,completedAtMs:performance.now()-started,phase,processes,driverMemory,
        page:Object.fromEntries(pageMetrics.metrics.filter(metric=>
          ['JSHeapUsedSize','JSHeapTotalSize','Nodes','JSEventListeners','TaskDuration','LayoutDuration'].includes(metric.name))
          .map(metric=>[metric.name,metric.value]))});
    }
    await sample('before');
    if(observer)timer=setInterval(()=>{
      if(!inFlight)inFlight=sample('interval').catch(()=>{}).finally(()=>{inFlight=undefined;});
    },intervalMs);
    for(let cycle=0;cycle<cycles;cycle++){
      for(let index=0;index<count;index++){
        const sentAt=performance.now();
        const outcome=await offerClassic('resource-'+cycle+'-'+index);
        assert.equal(outcome.state,'rendered');
        assert.equal(await notice.count(),1);
        latencies.push(performance.now()-sentAt);
        await notice.click();
        assert.equal(await notice.count(),0);
      }
      await sample('batch-ended');
      await delay(idleMs);
      await sample('idle-ended');
    }
    await preference.update(value=>({...value,notificationMaster:false}));
    assert.equal((await offerClassic('resource-off')).state,'suppressed');
    assert.equal(await notice.count(),0);
    clearInterval(timer);
    await inFlight;
    await sample('teardown');
    assert.equal(offers,count*cycles);
    assert.equal(latencies.length,count*cycles);
    const wallMs=performance.now()-started,cpuUs=process.cpuUsage(cpu);
    const endings=samples.at(-1).processes;
    const processDeltas=samples[0].processes.flatMap(before=>{
      if(!before.memory?.startTicks)return [];
      const after=endings.find(process=>process.id===before.id&&process.memory?.startTicks===before.memory.startTicks);
      if(!after||after.cpuSeconds<before.cpuSeconds)return [];
      const matched=samples.flatMap(sample=>sample.processes.filter(process=>
        process.id===before.id&&process.memory?.startTicks===before.memory.startTicks));
      const maximum=key=>{
        const values=matched.map(process=>process.memory[key]).filter(Number.isFinite);
        return values.length?Math.max(...values):null;
      };
      return [{id:before.id,type:before.type,startTicks:before.memory.startTicks,
        cpuDeltaSeconds:after.cpuSeconds-before.cpuSeconds,
        rssPeakBytes:maximum('rssBytes'),pssPeakBytes:maximum('pssBytes'),samples:matched.length}];
    });
    return {status:'MEASURED',pid:process.pid,processStartedAtUnixMs:performance.timeOrigin,
      wallMs,cpuUserUs:cpuUs.user,cpuSystemUs:cpuUs.system,peakRssBytes:Math.max(...samples.map(sample=>sample.driverMemory.rss)),heapRetainedBytes:samples.at(-1).driverMemory.heapUsed,
      throughputOpsPerSecond:latencies.length*1000/wallMs,completed:latencies.length,
      independentReadbacks:null,consolePresentation:{offers,stops,latenciesMs:latencies,liveAfterTeardown:0,diagnostics,resourceRequests},
      browserVersion:await cdp.send('Browser.getVersion'),processDeltas,samples,
      sampledIntervals:samples.filter(sample=>sample.phase==='interval').length};
  }finally{
    clearInterval(timer);
    await inFlight;
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
}
