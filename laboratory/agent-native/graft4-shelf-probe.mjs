// Packaged Shelf in Chromium HTTP with explicitly mocked Chrome and provider ports.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';

const root = resolve(process.argv[2]), packageRoot = resolve(root, 'dist/click2cloud');
const cameraRegression = process.argv.includes('--check-camera');
const captureArgument = process.argv.find(arg => arg.startsWith('--capture='));
const capture = captureArgument && resolve(captureArgument.slice('--capture='.length));
if (capture) await mkdir(capture, { recursive: true });
const require = createRequire(resolve(root,'package.json'));
const { chromium } = require('playwright-core');
const server = createServer(async (request, response) => {
 const pathname = new URL(request.url, 'http://fixture').pathname;
 const parent = pathname.startsWith('/tests/') ? root : packageRoot;
 const path = resolve(parent, '.' + pathname);
 if (!path.startsWith(parent + '/')) return response.writeHead(403).end();
 const mime = { '.js':'text/javascript', '.mjs':'text/javascript', '.html':'text/html', '.css':'text/css',
   '.json':'application/json', '.png':'image/png', '.woff2':'font/woff2', '.ttf':'font/ttf' }[extname(path)] || 'application/octet-stream';
 try { response.setHeader('Content-Type', mime); response.end(await readFile(path)); }
 catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
let browser;
const rows=[], camera=[], placement=[], logout=[], errors=[];
try {
 browser = await chromium.launch({ executablePath:'/usr/bin/chromium',headless:true });
 const page=await browser.newPage({viewport:{width:520,height:780},deviceScaleFactor:1,
   ...(capture || cameraRegression ? {reducedMotion:'reduce'} : {})});
 page.setDefaultTimeout(8500);
 page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(()=>{
  const host=import('/tests/manifest-browser-host.mjs'+location.search);
  const listeners=[], storageListeners=[];
  const connection={google:true,onedrive:true,dropbox:true};
  const targets=Object.keys(connection).map(provider=>({provider,accountId:'fixture-'+provider,
    rootId:'fixture-root',location:'redown-folder'}));
  const defaultRuleId='b388c118-6e65-42a0-aa52-167423121555';
  const rules={defaultRuleId,rules:[{ruleId:defaultRuleId,revision:1,destinations:[targets[0]]}]};
  globalThis.chrome = {runtime:{id:'fixture',getURL:path=>location.origin+'/'+path,
   onMessage:{addListener:fn=>listeners.push(fn),removeListener(){}},
   sendMessage:async m=>{
    if(m.channel==='recorder')return {state:'blocked',code:'NOT_STARTED'};
    if(m.channel==='redown-basic-v1'){
     if(['saves.pending','settings.getMenuDestination'].includes(m.op))return {ok:true,value:null};
     const provider=m.input.provider;
     if(m.op==='auth.logout'){
      connection[provider]=false;
      const key='redownRemoteBasicV1:auth:'+provider;
      for(const listener of storageListeners)listener({[key]:{oldValue:{},newValue:undefined}},'local');
     }
     return {ok:true,value:{connected:connection[provider],ready:connection[provider],authorized:connection[provider]}};
    }
    if(m.channel==='screenshot'){
     if(m.method==='read')return {state:'completed',data:rules};
     if(m.method==='select-default')return {state:'failed',code:'SCREENSHOT_SETTINGS_UNAVAILABLE'};
     return {state:'completed',data:targets.map(target=>({target,effectiveDestination:target,connected:connection[target.provider]}))};
    }
    return (await host).invoke({version:m.version,method:m.method,params:m.params});
   }},storage:{local:{get:async keys=>Object.fromEntries([keys].flat().map(k=>[k,JSON.parse(localStorage.getItem(k)??'null')??undefined])),
   set:async values=>{for(const [k,v] of Object.entries(values))localStorage.setItem(k,JSON.stringify(v));}},
   onChanged:{addListener:listener=>storageListeners.push(listener),removeListener(){}}},permissions:{request:async()=>false}};
 });
 await page.goto('http://127.0.0.1:'+server.address().port+'/extension/app.html?manifestProfile=source');
 await page.waitForFunction(()=>!!window.manifestFixture);
 const openSettings = async () => {
  await page.locator('#header-more').click();
  await page.getByRole('menuitem',{name:'Settings',exact:true}).click();
 };
 const openRemotes = () => page.locator('[data-view=remotes]').first().click();
 await openSettings();
 const options=await page.locator('#onyx-finish option').evaluateAll(items=>items.map(item=>item.value));
 for(const finish of options){
  await page.locator('#onyx-finish').selectOption(finish);
  await page.waitForFunction(name=>document.documentElement.dataset.onyxFinish===name,finish);
  for(const theme of ['light','dark']){
   await page.locator('#setting-theme').selectOption(theme);
   await page.waitForFunction(name=>document.documentElement.dataset.theme===name,theme);
   for(const width of [280,360,520]){
    await page.setViewportSize({width,height:780});
    const item=await page.evaluate(()=>{
     const header=document.querySelector('.app-header'), footer=document.querySelector('#manage-slot');
     const tab=header.querySelector('nav>button');
     const styles=el=>{const s=getComputedStyle(el);return {background:s.backgroundColor,border:s.borderColor,font:s.fontFamily,color:s.color};};
     return {theme:document.documentElement.dataset.theme,finish:document.documentElement.dataset.onyxFinish,
         width:innerWidth,scrollWidth:document.documentElement.scrollWidth,header:styles(header),footer:styles(footer),tab:styles(tab)};
    });
    rows.push(item);
    if (capture && ['onyx','midnight-violet'].includes(finish) && width !== 360) {
     const tag = finish + '-' + theme + '-' + width;
     await page.evaluate(() => document.fonts.ready);
     await page.screenshot({path:resolve(capture,tag+'-settings.png')});
     await openRemotes();
     await page.locator('.remote-provider[data-onyx-connected]').first().waitFor();
     await page.mouse.move(0,0);
     await page.screenshot({path:resolve(capture,tag+'-remotes.png')});
     await openSettings();
    }
   }
  }
 }
 await openRemotes();
 const ambient=await page.locator('.cluddy-ambient').count();
 if(ambient)await page.waitForFunction(()=>document.querySelectorAll('.cluddy-outline:not([hidden])').length>0);
 const decoration=await page.evaluate(()=>({ambient:document.querySelectorAll('.cluddy-ambient').length,
  visibleOutlines:document.querySelectorAll('.cluddy-outline:not([hidden])').length,viewport:innerWidth}));
 if (!capture || cameraRegression) for(const theme of (cameraRegression ? ['dark','light'] : ['dark'])) {
  await openSettings();
  await page.locator('#setting-theme').selectOption(theme);
  await page.waitForFunction(name => document.documentElement.dataset.theme === name, theme);
  await openRemotes();
  for(const width of [280,520]){
  await page.setViewportSize({width,height:780});
  await page.reload();
  await page.waitForFunction(()=>!!window.manifestFixture);
  await page.locator('.remotes-page').waitFor();
  await page.waitForFunction(()=>document.querySelectorAll('.cluddy-outline:not([hidden])').length>0);
  placement.push(await page.evaluate(()=>({width:innerWidth,
   visibleOutlines:document.querySelectorAll('.cluddy-outline:not([hidden])').length,
   fieldClipped:getComputedStyle(document.querySelector('.cluddy-ambient')).clipPath!=='none'})));
  for(const provider of ['google','onedrive','dropbox']){
   const card=page.locator('.remote-provider[aria-labelledby="remote-provider-'+provider+'"]');
   const button=card.locator('[data-screenshot-default]');
   await button.waitFor({state:'visible'});
   await page.waitForFunction(id=>!document.querySelector('[aria-labelledby="remote-provider-'+id+'"] [data-screenshot-default]').disabled,provider);
   const measure=()=>card.evaluate(element=>{
    const camera=element.querySelector('[data-screenshot-default]');
    const error=element.querySelector('[data-camera-feedback]');
    const cardRect=element.getBoundingClientRect(), errorRect=error.getBoundingClientRect();
    return {height:cardRect.height,pressed:camera.getAttribute('aria-pressed'),
      cameraColor:getComputedStyle(camera).color,error:error.textContent,role:error.getAttribute('role'),
      headingHeight:element.querySelector('.remote-provider-heading').getBoundingClientRect().height,
      feedbackWidth:errorRect.width,cardWidth:cardRect.width,overflow:error.scrollWidth-error.clientWidth};
   });
   const before=await measure();
   await button.click();
   await card.locator('[data-camera-feedback]').waitFor({state:'visible'});
   await page.waitForFunction(id=>!document.querySelector('[aria-labelledby="remote-provider-'+id+'"] [data-screenshot-default]').hasAttribute('aria-busy'),provider);
   await page.mouse.move(0,0);
   await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
   const after=await measure();
   await page.waitForTimeout(650);
   const settled=await measure();
   camera.push({theme,width,provider,before,after,settled});
   if (cameraRegression) {
    const label = [theme,width,provider].join('/');
    assert.equal(settled.pressed, String(provider === 'google'), label);
    if (provider === 'google') assert.equal(settled.cameraColor, before.cameraColor, label);
    assert.equal(settled.role, 'status', label);
    assert.match(settled.error, /Could not confirm.*Check Screenshots/, label);
    assert.equal(settled.headingHeight, before.headingHeight, label);
    assert(settled.feedbackWidth >= settled.cardWidth - 2 && settled.overflow <= 1, label);
    await card.locator('[data-logout]').click();
    await card.locator('[data-logout]').waitFor({state:'hidden'});
    await page.waitForFunction(id => document.querySelector('[data-provider='+id+'] [data-screenshot-default]').disabled, provider);
    const signedOut=await measure();
    assert.equal(signedOut.pressed, settled.pressed, label);
    assert.equal(signedOut.error, settled.error, label);
    assert.equal(signedOut.headingHeight, settled.headingHeight, label);
    assert(signedOut.feedbackWidth >= signedOut.cardWidth - 2 && signedOut.overflow <= 1, label);
    logout.push({theme,width,provider,signedOut});
   }
  }
  }
 }
 if (cameraRegression) {
  assert.equal(camera.length, 12);
  assert.equal(logout.length, camera.length);
  assert.deepEqual(errors, []);
 }
 console.log(JSON.stringify({scope:'packaged Shelf served via loopback, synthetic Chrome and provider ports',options,rows,camera,logout,placement,decoration,errors},null,2));
} catch(error) {
 console.log(JSON.stringify({scope:'packaged Shelf served via loopback, synthetic Chrome and provider ports',rows,camera,logout,errors,failed:String(error)},null,2));
 process.exitCode=1;
} finally {
 await browser?.close();
 server.close();
}
