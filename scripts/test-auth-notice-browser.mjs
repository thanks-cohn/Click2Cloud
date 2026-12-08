import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {chromium} from 'playwright-core';
import {createVisualFeedbackPreference} from '../src/aesthetic/visual-feedback.mjs';
import {createClosedShelfSaveNotice} from '../src/chrome/save-notice.mjs';

const root=resolve(process.env.C2C_AUTH_NOTICE_PACKAGE??'dist/click2cloud');
const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json',
  '.png':'image/png','.webp':'image/webp'};
const server=createServer(async(request,response)=>{
  const pathname=new URL(request.url,'http://fixture').pathname;
  if(['/example','/extension/app.html'].includes(pathname)){
    response.setHeader('Content-Type','text/html');
    return response.end('<!doctype html><main>Original view</main><script src="/extension/console-save-notice.js"></script>');
  }
  const path=resolve(root,'.'+pathname);
  if(!path.startsWith(root+sep))return response.writeHead(404).end();
  try{
    let bytes=await readFile(path);
    if(pathname==='/extension/console-save-notice.js'){
      // HTTP fixture for the packaged receiver; only its app origin differs.
      bytes=bytes.toString().replace("location.protocol === 'chrome-extension:' && location.pathname === '/extension/app.html'",
        "location.pathname === '/extension/app.html'");
    }
    response.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(bytes);
  }catch{response.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium',headless:true});
  const context=await browser.newContext({viewport:{width:550,height:660},reducedMotion:'reduce'});
  let listen,tabPage,active,protectedPage=false;
  const base={id:'fixture',frameId:0};
  const windowId=31,tabId=21,appUrl=origin+'/extension/app.html';
  const tab={id:tabId,windowId,url:origin+'/example'};
  const appSender={...base,documentId:'shelf',url:appUrl};
  const tabSender={...base,documentId:'page',tab,url:tab.url};
  await context.exposeBinding('fixtureResponse',({page},message)=>new Promise(resolve=>{
    const kept=listen(message,page===tabPage?tabSender:appSender,resolve);
    if(!kept)resolve();
  }));
  await context.addInitScript(({origin,windowId})=>{
    const listeners=new Set();
    const attach=Element.prototype.attachShadow;
    Element.prototype.attachShadow=function(options){return attach.call(this,{...options,mode:'open'});};
    window.fixtureNotice=message=>new Promise(resolve=>{
      const answers=[];
      for(const receive of listeners)answers.push(receive(message,{id:'fixture'},resolve));
      if(!answers.some(Boolean))resolve(false);
    });
    window.fixturePorts=[];
    window.chrome={runtime:{id:'fixture',getURL:path=>origin+'/'+path,sendMessage:message=>fixtureResponse(message),
      onMessage:{addListener:receive=>listeners.add(receive)},connect(){
        const callbacks=[];
        const port={onDisconnect:{addListener:fn=>callbacks.push(fn)},disconnect(){}};
        window.fixturePorts.push(()=>callbacks.forEach(fn=>fn()));
        return port;
      }},
      tabs:{getCurrent:async()=>undefined},windows:{getCurrent:async()=>({id:windowId})}};
  },{origin,windowId});
  tabPage=await context.newPage();
  const shelf=await context.newPage();
  await tabPage.goto(tab.url);await shelf.goto(appUrl);
  let stored={};
  const preferences=createVisualFeedbackPreference({local:{async get(){return stored;},async set(values){Object.assign(stored,values);}}});
  await preferences.ready;
  const starts=[],cancellations=[];
  const dispatch=(page,message)=>page.evaluate(message=>fixtureNotice(message),message);
  const service=createClosedShelfSaveNotice({preferences,isClosed:async()=>active===tabPage,
    chrome:{runtime:{id:'fixture',getURL:path=>origin+'/'+path,onMessage:{addListener:fn=>listen=fn},
      sendMessage:message=>active===shelf?dispatch(shelf,message):false},
      tabs:{get:async()=>tab,query:async()=>[tab],sendMessage:(_,message)=>protectedPage?undefined:dispatch(tabPage,message)}},
    reconnect(provider,source,login){
      starts.push({provider,source,login});
      const pending=Promise.withResolvers();
      return {result:pending.promise,cancel(){
        cancellations.push(provider);pending.resolve({state:'cancelled'});
        return {state:'cancelled',browserMayRemain:true};
      }};
    }});
  const host=page=>page.locator('[data-redown-auth-notice]');
  const seen=[];
  const providers=['google','onedrive','dropbox','cloudflare'];
  for(const page of [shelf,tabPage]){
    active=page;
    await page.bringToFront();
    for(const provider of providers){
      for(const notificationMaster of [true,false])for(const loginNotifications of [true,false])for(const authSuccessNotifications of [true,false]){
        const tag=[page===shelf?'shelf':'page',provider,notificationMaster,loginNotifications,authSuccessNotifications].join('/');
        await preferences.update(value=>({...value,notificationMaster,loginNotifications,authSuccessNotifications,
          notifications:false,debugPopupChoice:false,notificationSize:'small',notificationPosition:'center',notificationsWhileOpen:false}));
        const id=tag+'-login',login=await service.login(provider,id,{windowId},{sad:true,operationId:id});
        assert.equal(login.state,loginNotifications?'rendered':'suppressed',tag);
        if(loginNotifications){
          await host(page).waitFor();
          const box=await host(page).boundingBox();
          assert.equal(box.width,422,tag);
          assert.equal(box.x+box.width,542,tag);
          await host(page).getByRole('button',{name:'Dismiss authentication notification'}).click();
          await host(page).waitFor({state:'detached'});
          assert.equal((await service.login(provider,id,{windowId},{sad:true,operationId:id})).state,'duplicate');
        }
        const success=await service.authenticated(provider,tag+'-success',{windowId});
        assert.equal(success.state,authSuccessNotifications?'rendered':'suppressed',tag);
        if(authSuccessNotifications){
          await host(page).waitFor();
          if(provider!=='cloudflare')await host(page).getByText('Good to Go!',{exact:true}).waitFor();
          await host(page).getByRole('button',{name:'Dismiss authentication notification'}).click();
          await host(page).waitFor({state:'detached'});
        }
        assert.equal(await host(page).count(),0,tag);seen.push(tag);
      }
    }
  }
  assert.equal(starts.length,0,'delivery must not open auth');
  await preferences.update(value=>({...value,loginNotifications:true}));
  const source={windowId,tabId,documentId:'page',url:tab.url};
  await service.login('dropbox','original-operation',source,{sad:true,operationId:'original-operation'});
  const competing=await service.login('dropbox','competing-operation',source,{sad:true,operationId:'competing-operation'});
  assert.equal(competing.state,'suppressed-overload');
  await host(tabPage).getByRole('button',{name:'Reconnect',exact:true}).click();
  await host(tabPage).getByText('Connecting…',{exact:true}).waitFor();
  await host(tabPage).getByRole('button',{name:'Cancel',exact:true}).click();
  await host(tabPage).getByText(/Close any remaining browser sign-in/).waitFor();
  assert.equal(starts.length,1);
  assert.equal(starts[0].login.operationId,'original-operation');
  assert.deepEqual(cancellations,['dropbox']);
  assert.equal(tabPage.url(),tab.url);
  assert.equal(shelf.url(),appUrl);
  await tabPage.evaluate(()=>fixturePorts.at(-1)());
  await host(tabPage).waitFor({state:'detached'});
  await preferences.update(value=>({...value,loginNotifications:false}));
  await preferences.update(value=>({...value,loginNotifications:true}));
  assert.equal(await host(tabPage).count(),0);
  protectedPage=true;
  assert.equal((await service.login('cloudflare','protected',{windowId},{sad:true})).state,'surface-unavailable');
  assert.equal(starts.length,1);
  assert.equal(await host(tabPage).count(),0);
  console.log(JSON.stringify({browser:browser.version(),truthTableRows:seen.length,providers,surfaces:['packaged Shelf fixture','packaged page fixture'],
    cancel:true,originalIntent:true,protectedSuppression:true,portDisconnect:true}));
}finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
