import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';

const output=resolve(process.env.C2C_LOADING_EVIDENCE??'work/redown-loading');
const built=resolve(process.env.C2C_LOADING_BUILD??'dist/click2cloud');
const {version_name:version}=JSON.parse(await readFile(join(built,'manifest.json')));
const references=resolve('codex/redown-1.0.1/visual-reference');
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://fixture').pathname;
 try{
  const data=path==='/'?'<main></main><link rel="stylesheet" href="/extension/app.css">':
   await readFile(path.startsWith('/reference/')?join(references,path.slice(10)):join(built,path));
  res.setHeader('Content-Type',({'.mjs':'text/javascript','.css':'text/css','.png':'image/png'})[extname(path)]??'text/html');
  if(!path.startsWith('/reference'))res.setHeader('Content-Security-Policy',"script-src 'self';style-src 'self';object-src 'none'");
  res.end(data);
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium'});
const page=await browser.newPage({viewport:{width:320,height:730}});
const evidence={version,browser:browser.version(),measurements:[],comparison:[],errors:[],cases:[],firstFrames:[],revealTimings:[]};
page.on('pageerror',error=>evidence.errors.push(error.message));
await page.goto('http://127.0.0.1:'+server.address().port);
try{
 await page.evaluate(async()=>{
  const {mountCloudy}=await import('/src/explorer/loading-visuals/cloudy.mjs');
  const root=document.querySelector('main');root.style.cssText='position:relative;width:270px;height:174px;background:#242830';
  window.art={make(options){
   this.visual?.destroy();this.visual=mountCloudy(root,options);this.visual.setPaused(false);
  }};
  const painted=CanvasRenderingContext2D.prototype.fillRect;
  window.calls=0;window.frames=0;
  const raf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=callback=>raf(time=>{window.frames++;return callback(time);});
  CanvasRenderingContext2D.prototype.fillRect=function(...args){window.calls++;return painted.apply(this,args);};
 });
 for(const appearance of ['mono','gray','green','console']){
  for(const floating of [false,true]){
   for(const full of [false,true]){
    const options={appearance,floating,full};
    const initial=await page.evaluate(options=>{
     art.make(options);
     const host=art.visual.element,canvas=host.shadowRoot.querySelector('canvas');
     const pixels=canvas?.getContext('2d').getImageData(0,64,canvas.width,16).data;
     return {stage:host.dataset.stage,pixelGlyphs:pixels?.some((value,index)=>index%4===0&&value===255)??false,
      captionHidden:host.shadowRoot.querySelector('.caption').hidden};
    },options);
    assert.equal(initial.stage,'0');
    if(appearance==='mono'){
     assert.equal(initial.pixelGlyphs,['1.0.4','1.0.5'].includes(version));
     assert.equal(initial.captionHidden,['1.0.4','1.0.5'].includes(version));
     evidence.firstFrames.push({...options,...initial});
    }
    await page.waitForFunction(()=>art.visual.element.dataset.stage==='1');
    if(full){
     await page.waitForFunction(()=>art.visual.element.dataset.stage==='2');
     await page.waitForFunction(()=>art.visual.element.dataset.stage==='3');
    }
    const before=await page.evaluate(()=>window.calls);
    await page.waitForTimeout(525);
    const measured=await page.evaluate(()=>window.calls)-before;
    evidence.measurements.push({...options,fillRectCallsOver525ms:measured});
    if(appearance!=='console')assert(measured>0);
    await page.screenshot({path:join(output,`${appearance}-${floating?'floating':'embedded'}-${full?'full':'simple'}.png`)});
    const count=await page.evaluate(()=>{art.visual.setPaused(true);return window.calls;});
    await page.waitForTimeout(170);
    assert.equal(await page.evaluate(()=>window.calls),count);
    await page.evaluate(()=>art.visual.destroy());
    assert.equal(await page.locator('.cloudy-loader').count(),0);
   }
  }
 }
 evidence.cases.push('All four appearances, embedded and floating, staged simple and full motion, pause and disposal under restrictive CSP');
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Performance.enable');
 const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]));
 for(const fixture of ['v2-archive','v3-archive','v4-simple','v4-full','math']){
  await page.evaluate(async fixture=>{
   art.visual?.destroy();
   const root=document.querySelector('main');
   if(fixture.endsWith('archive')){
    const name=fixture.split('-')[0];
    const {mountCloudyLoader}=await import('/reference/redown-cloudy-loader-'+name+'/cloudy-loader.mjs');
    const source=mountCloudyLoader(root);
    art.visual={destroy:()=>source.dispose()};
   }else if(fixture==='math'){
    const {mountLoadingVisual}=await import('/src/explorer/loading-visual.mjs');
    art.visual={destroy:mountLoadingVisual(root,{mode:'math'})};
   }else art.make({appearance:'mono',full:fixture==='v4-full'});
  },fixture);
  await page.waitForTimeout(700);
  const before=await metrics();
  const start=await page.evaluate(()=>({calls,frames}));
  await page.waitForTimeout(1000);
  const end=await page.evaluate(()=>({calls,frames}));
  const after=await metrics();
  evidence.comparison.push({fixture,intervalMs:1000,fillRectCalls:end.calls-start.calls,
   rafCallbacks:end.frames-start.frames,rendererTaskMs:Math.round((after.TaskDuration-before.TaskDuration)*1000),
   rendererScriptMs:Math.round((after.ScriptDuration-before.ScriptDuration)*1000)});
 }
 await page.evaluate(()=>art.visual.destroy());
 await page.evaluate(async()=>{
  const {mountPreparationReceiver}=await import('/extension/preparation-notice.mjs');
  window.prepProjection=null;window.prepRenderers=new Set();
  mountPreparationReceiver({runtime:{id:'fixture',onMessage:{addListener:fn=>prepRenderers.add(fn)},
   sendMessage:async()=>prepProjection}});
  window.paintPrep=token=>{
   prepProjection=token;
   for(const render of prepRenderers)render({channel:'redown-preparation-notice',refresh:true},{id:'fixture'});
  };
 });
 assert.equal(await page.locator('.cloudy-loader[data-preparing]').count(),0);
 await page.evaluate(()=>paintPrep('active-attempt'));
 await page.locator('.cloudy-loader[data-preparing][data-stage="3"]').waitFor();
 await page.evaluate(()=>paintPrep('active-attempt'));
 assert.equal(await page.locator('.cloudy-loader[data-preparing]').count(),1);
 await page.evaluate(()=>document.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:true})));
 await page.locator('.cloudy-loader[data-preparing]').waitFor({state:'detached'});
 await page.evaluate(()=>document.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:false})));
 await page.locator('.cloudy-loader[data-preparing][data-stage="3"]').waitFor();
 await page.evaluate(()=>paintPrep(null));
 await page.locator('.cloudy-loader[data-preparing]').waitFor({state:'detached'});
 evidence.cases.push('Worker receiver follows an active snapshot, deduplicates, yields to live feedback and clears on a terminal snapshot');
 await page.evaluate(()=>{art.make({immediate:true,floating:true,label:'Preparing Worker',announce:true});});
 assert.equal(await page.locator('.cloudy-loader').getAttribute('data-stage'),'3');
 await page.screenshot({path:join(output,'worker-immediate.png')});
 await page.evaluate(()=>art.visual.setReducedMotion(true));
 assert.equal(await page.locator('.cloudy-loader').getAttribute('data-stage'),'0');
 await page.evaluate(()=>{
  art.visual.destroy();
  HTMLCanvasElement.prototype.getContext=()=>{throw Error('fixture canvas failure');};
  art.make({immediate:true});
 });
 assert.equal(await page.locator('.cloudy-loader').getAttribute('data-failed'),'');
 assert.equal(await page.locator('.cloudy-loader .caption').textContent(),'Loading...');
 // A failed scene remains static even if a later update is possible.
 await page.evaluate(()=>{art.visual.update({progress:.42});art.visual.destroy();});
 evidence.cases.push('Immediate full Worker scene, reduced motion, failed canvas mounts fall open without retries');
 await page.evaluate(async()=>{
  const {revealImage}=await import('/src/explorer/image-reveal.mjs');
  const image=new Image();
  image.src='/extension/icons/loading-preview-sample.png';
  await image.decode();
  const frame=document.querySelector('main');frame.append(image);
  window.demo=(style,speed)=>{
   window.reveal?.();
   window.reveal=revealImage(frame,image,{style,speed});
  };
 });
 await page.evaluate(()=>demo('retro',.25));
 assert.equal(await page.locator('.image-reveal span').count(),10);
 await page.waitForTimeout(400);
 await page.screenshot({path:join(output,'retro-reveal.png')});
 await page.evaluate(()=>demo('fade',.25));
 assert.equal(await page.locator('.image-reveal').count(),0);
 assert(await page.locator('img').evaluate(image=>image.getAnimations().length===1));
 await page.screenshot({path:join(output,'fade-reveal.png')});
 await page.evaluate(()=>demo('instant',1));
 assert.equal(await page.locator('img').evaluate(image=>image.getAnimations().length),0);
 evidence.cases.push('Decoded image, alternating bounded strips, fade, immediate cancellation and instant');
 for(const [style,base] of [['retro',400],['fade',320]]){
  for(const speed of [.25,1,2]){
   const timing=await page.evaluate(async({style,speed})=>{
    const start=performance.now();
    demo(style,speed);
    const animations=document.querySelector('main').getAnimations({subtree:true});
    const endTime=Math.max(...animations.map(animation=>animation.effect.getComputedTiming().endTime));
    await Promise.allSettled(animations.map(animation=>animation.finished));
    return {style,speed,endTime,observedMs:Math.round(performance.now()-start),animations:animations.length};
   },{style,speed});
   assert.equal(timing.endTime,base/speed);
   assert.equal(timing.animations,style==='retro'?10:1);
   assert(timing.observedMs>=timing.endTime-55);
   evidence.revealTimings.push(timing);
  }
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await page.evaluate(()=>{
  demo('retro',.25);
  return document.querySelector('main').getAnimations({subtree:true}).length;
 }),0);
 assert.deepEqual(evidence.errors,[]);
 evidence.result='PASS';
}catch(error){evidence.result='FAIL';evidence.failure=error.stack;process.exitCode=1;}
finally{
 await browser.close();await new Promise(resolve=>server.close(resolve));
 await writeFile(join(output,'results.json'),JSON.stringify(evidence,null,2)+'\n');
 console.log(JSON.stringify(evidence));
}
