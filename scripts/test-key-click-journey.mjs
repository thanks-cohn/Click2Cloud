import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';

const keys={'Alt+Click':['Alt'],'Ctrl+Shift+Click':['Control','Shift']};
export async function keyClick(page,locator,gesture='Alt+Click',options={}) {
  await page.bringToFront();
  if(process.env.REDOWN_KEY_CLICK_XTEST==='1'){
    const box=await locator.boundingBox();
    assert(box);
    const offset=await page.evaluate(()=>({top:screenY+outerHeight-innerHeight,left:screenX}));
    const chord=gesture==='Alt+Click'?['Alt_L']:['Control_L','Shift_L'];
    execFileSync(process.env.REDOWN_LAB_PYTHON??'python3',['tests/fixtures/screenshot-x11.py','gesture',
      String(Math.round(offset.left+box.x+box.width/2)),String(Math.round(offset.top+box.y+box.height/2)),
      options.button==='middle'?'2':options.button==='right'?'3':'1',...chord]);
    return;
  }
  for(const key of keys[gesture])await page.keyboard.down(key);
  try{await locator.click(options);}
  finally{for(const key of [...keys[gesture]].reverse())await page.keyboard.up(key);}
}

export async function runKeyClickJourney({context,sw,site,appUrl,open,basicLogin,fixture,ordinaryImage,wait,evidence}){
  const log=evidence.keyClick={input:process.env.REDOWN_KEY_CLICK_XTEST==='1'?'Chrome X11 XTest':'Chromium CDP keyboard/pointer',authorization:'isolated fixture',cases:[]};
  const check=(id,details={})=>log.cases.push({id,status:'PASS',...details});
  const app=await context.newPage();
  await app.goto(appUrl);
  const assignment=()=>sw.evaluate(()=>chrome.commands.getAll());
  if(process.env.REDOWN_KEY_CLICK_CHROME_COMMANDS==='1'){
    const shortcuts=await context.newPage();
    await shortcuts.goto('chrome://extensions/shortcuts');
    await shortcuts.getByRole('button',{name:'Edit shortcut Open or close Shelf History for REDOWN',exact:true}).click();
    await shortcuts.keyboard.press('Alt+Shift+J');
    await shortcuts.getByRole('button',{name:'Edit shortcut Open File Explorer and focus filename search for REDOWN',exact:true}).click();
    await shortcuts.keyboard.press('Backspace');
    await wait(async()=>{
      const commands=await assignment();
      return commands.find(row=>row.name==='shelf.history.toggle')?.shortcut==='Alt+Shift+J'&&
        commands.find(row=>row.name==='shelf.explorer.search')?.shortcut==='';
    },'Chrome committed a custom and a cleared assignment');
    await shortcuts.close();
    check('chrome-ui-custom-and-cleared-assignments',{history:'Alt+Shift+J',explorerSearch:''});
  }
  const before=await assignment();
  assert.equal(before.filter(({name})=>name!=='_execute_action').length,4);
  const call=(method,params={})=>app.evaluate(({method,params})=>
    chrome.runtime.sendMessage({channel:'engine',version:'3+1.1',method,params}),{method,params});
  const config=async()=>{const result=await call('getPointerBindings');assert.equal(result.state,'completed',JSON.stringify(result));return result.data;};
  const source=async suffix=>{
    const page=await context.newPage();
    await page.goto('https://'+site+'/ordinary-'+suffix);
    await page.waitForFunction(()=>document.querySelector('#source').naturalWidth>0);
    return page;
  };
  const first=await source('one'),second=await source('two');
  const writes=()=>Object.values(fixture.providers).reduce((count,row)=>count+row.writes.length,0);
  await keyClick(first,first.locator('#source'));
  assert.equal((await config()).bindings.length,0);
  await delay(240);
  assert.equal(writes(),0);
  check('unset-and-ordinary-browsing');

  await app.bringToFront();
  for(const provider of ['google','onedrive','dropbox'])await basicLogin(app,provider);
  await open(app,'Key + Click');
  await app.getByRole('heading',{name:'Key + Click',exact:true}).waitFor();
  let form=app.locator('.screenshot-page form');
  const status=app.locator('.screenshot-page > [role=status]');
  const add=async()=>{await app.getByRole('button',{name:'Add binding'}).click();await form.waitFor();};
  const select=label=>form.getByLabel('Destination provider').selectOption({label:label+' · Connected'});
  const save=async()=>{await form.getByRole('button',{name:'Save',exact:true}).click();await form.waitFor({state:'detached',timeout:8000})
    .catch(async error=>{error.message+=' '+await status.textContent();throw error;});};
  async function receive(provider,basename,after=0){
    const file=await wait(()=>fixture.providers[provider].writes.slice(after).find(row=>row.name===basename+'.png'),
      provider+' publication '+basename);
    assert.deepEqual(file.body,ordinaryImage);
    const result=await wait(async()=>{
      const rows=await app.evaluate(()=>chrome.runtime.sendMessage({channel:'redown-basic-v1',api:1,op:'history.list',input:{}}));
      return rows.value?.items.find(row=>row.provider===provider&&row.objectId===file.id&&row.state==='SAVED');
    },'verified '+basename+' receipt');
    assert.equal(result.destination.accountId,'isolated-account');
    assert.equal(result.objectId,file.id);
    assert.equal(result.confirmed,true);
    return {provider,filename:file.name,bytes:file.body.length,sha256:createHash('sha256').update(file.body).digest('hex'),
      operationId:result.id,...(result.destination.rootId?{rootId:result.destination.rootId}:{}),
      ...(result.destination.namespace?{namespace:result.destination.namespace}:{}),
      ...(result.destination.path?{path:result.destination.path}:{})};
  }
  await add();
  assert.equal(await form.getByLabel('Gesture').inputValue(),'Alt+Click');
  await form.getByLabel('Website',{exact:true}).fill('https://'+site+'/any/path');
  await select('Google Drive');
  await form.getByRole('button',{name:'Cancel'}).click();
  assert.equal((await config()).revision,0);
  check('cancel-without-mutation');
  await add();
  await form.getByLabel('Website',{exact:true}).fill('https://'+site+'/any/path');
  await select('Google Drive');
  await save();
  const initial=await config();
  assert.equal(initial.revision,1);
  assert.equal(initial.bindings[0].host,site);
  await keyClick(first,first.locator('#source'));
  check('alt-google',await receive('google','ordinary-one'));
  await sw.evaluate(()=>{
    const original=chrome.tabs.sendMessage.bind(chrome.tabs);
    globalThis.pointerFixture={hold:true,pending:[],observed:[],flush(){
      this.hold=false;
      for(const args of this.pending.splice(0))void original(...args).catch(()=>{});
    }};
    chrome.tabs.sendMessage=(...args)=>{
      if(args[1]?.channel==='redown-key-click'&&pointerFixture.hold){pointerFixture.pending.push(args);return Promise.resolve();}
      return original(...args);
    };
    chrome.runtime.onMessage.addListener(message=>{
      if(message?.channel==='redown-key-click'&&message.action==='save')
        pointerFixture.observed.push({revision:message.revision,trigger:message.trigger});
    });
  });
  const appButton=label=>app.getByRole('button',{name:label+' Alt + Click on '+site,exact:true});
  await app.bringToFront();
  await appButton('Edit').click();
  await select('OneDrive');
  await save();
  const edited=await config();
  assert.equal(edited.revision,2);
  assert.equal(edited.bindings[0].id,initial.bindings[0].id);
  await wait(()=>sw.evaluate(()=>pointerFixture.pending.length>0),'held revision update');
  await keyClick(first,first.locator('#source'));
  await wait(()=>sw.evaluate(()=>pointerFixture.observed.some(row=>row.revision===1)),'old gesture reached the actual worker');
  await delay(300);
  assert.equal(writes(),1);
  await sw.evaluate(()=>pointerFixture.flush());
  check('delayed-binding-revision-rejects-original-click',{oldRevision:1,newRevision:2,writeCount:1});
  await keyClick(first,first.locator('#source'));
  const a=await receive('onedrive','ordinary-one');
  await keyClick(second,second.locator('#source'));
  const b=await receive('onedrive','ordinary-two');
  assert.notEqual(a.operationId,b.operationId);
  assert.deepEqual(fixture.providers.google.writes.map(file=>file.name),['ordinary-one.png']);
  check('two-existing-tabs-route-after-edit',{receipts:[a,b]});

  await app.bringToFront();
  await appButton('Disable').click();
  await appButton('Enable').waitFor();
  const prior=writes();
  for(const page of [first,second])await keyClick(page,page.locator('#source'));
  await delay(330);
  assert.equal(writes(),prior);
  check('two-existing-tabs-disable',{revision:(await config()).revision});
  await app.bringToFront();
  await appButton('Enable').click();
  await appButton('Disable').waitFor();
  await add();
  await form.getByLabel('Website',{exact:true}).fill(site);
  assert.equal(await form.locator('option[value="Alt+Click"]').evaluate(option=>option.disabled),true);
  await form.getByLabel('Gesture').selectOption('Ctrl+Shift+Click');
  await select('Dropbox');
  await save();

  const scoped=await source('new-tab');
  await keyClick(scoped,scoped.locator('#source'),'Ctrl+Shift+Click');
  const dropbox=await receive('dropbox','ordinary-new-tab');
  assert.equal(dropbox.namespace,'2345678');
  assert.equal(dropbox.path,'/ordinary-new-tab.png');
  check('ctrl-shift-dropbox-new-tab',dropbox);

  const noWrite=writes(), popups=context.pages().length;
  await scoped.locator('#source').click();
  await scoped.evaluate(()=>document.querySelector('#source').dispatchEvent(new MouseEvent('click',
    {altKey:true,detail:1,bubbles:true,composed:true})));
  await scoped.keyboard.press('Alt');
  await keyClick(scoped,scoped.locator('#source'),'Alt+Click',{button:'middle'});
  for(const selector of ['#editable','#captured','#cancelled','#closed'])
    await keyClick(scoped,scoped.locator(selector));
  await keyClick(scoped,scoped.frameLocator('iframe').locator('#framed'));
  const popup=context.waitForEvent('page');
  await keyClick(scoped,scoped.locator('#linked'),'Ctrl+Shift+Click');
  const linked=await popup;
  await linked.waitForURL('**/ordinary-linked-destination');
  assert.equal(context.pages().length,popups+1);
  await linked.close();
  const browserActions=await scoped.evaluate(()=>observed);
  assert(browserActions.some(row=>row.id==='source'&&row.trusted&&!row.alt&&!row.ctrl&&!row.shift&&!row.defaultPrevented));
  assert(browserActions.some(row=>row.id==='source'&&!row.trusted&&row.alt));
  assert(browserActions.some(row=>row.id==='captured'&&row.defaultPrevented));
  assert(browserActions.some(row=>row.id==='cancelled'&&row.defaultPrevented));
  assert(browserActions.some(row=>row.id==='linked'&&row.ctrl&&row.shift&&!row.defaultPrevented));
  await scoped.bringToFront();
  await scoped.locator('#ordinary-link').click();
  await scoped.waitForURL('**/ordinary-destination');
  await delay(350);
  assert.equal(writes(),noWrite);
  check('no-accidental-writes-and-site-behavior',{ordinaryNavigation:true,linkedNewTab:true,browserActions});

  await keyClick(second,second.locator('#open #shadow-image'));
  check('open-shadow',await receive('onedrive','ordinary-open'));
  await app.bringToFront();
  await open(app,'History');
  for(const receipt of [a,b,dropbox]){
    const card=app.locator('[data-provider="'+receipt.provider+'"]').filter({hasText:receipt.filename});
    await card.getByText('Verified',{exact:true}).waitFor();
  }
  const counter=await app.evaluate(()=>chrome.runtime.sendMessage({channel:'redown-basic-v1',api:1,op:'counter.get',input:{}}));
  assert.equal(counter.value.count,writes());
  check('history-and-accounting-independent-of-gesture',{verifiedRows:3,settledWrites:counter.value.count});
  if(process.env.REDOWN_KEY_CLICK_EXTENDED==='1'){
    const held=await source('held');
    await held.bringToFront();
    await held.keyboard.down('Alt');
    try{
      await held.locator('#source').click();
      await held.locator('#second').click();
    }finally{await held.keyboard.up('Alt');}
    const repeated=await Promise.all([receive('onedrive','ordinary-held'),receive('onedrive','ordinary-second')]);
    assert.notEqual(repeated[0].operationId,repeated[1].operationId);
    check('two-primary-clicks-with-alt-held',{receipts:repeated});
    const [otherWindow]=await Promise.all([
      context.waitForEvent('page'),
      app.evaluate(url=>chrome.windows.create({url,focused:true}), 'https://'+site+'/ordinary-window')
    ]);
    await otherWindow.waitForLoadState();
    await keyClick(otherWindow,otherWindow.locator('#source'));
    check('second-chrome-window',await receive('onedrive','ordinary-window'));
    await otherWindow.close();
    const lost=await source('lost-ack');
    fixture.loseDropboxAck=true;
    const beforeLost=fixture.providers.dropbox.writes.length;
    await keyClick(lost,lost.locator('#source'),'Ctrl+Shift+Click');
    const outcome=await wait(async()=>{
      const reply=await app.evaluate(()=>chrome.runtime.sendMessage({channel:'redown-basic-v1',api:1,op:'history.list',input:{}}));
      return reply.value?.items.find(row=>row.filename==='ordinary-lost-ack.png'&&row.provider==='dropbox'&&row.state==='UNCERTAIN');
    },'uncertain Dropbox terminal result after a real gesture');
    assert(!outcome.confirmed&&!outcome.retryable);
    await delay(350);
    assert.equal(fixture.providers.dropbox.writes.length,beforeLost+1);
    assert.deepEqual(fixture.providers.dropbox.writes.at(-1).body,ordinaryImage);
    check('lost-acknowledgement-no-publication-replay',{state:outcome.state,providerWrites:1,retryable:false});
  }
  await sw.evaluate(()=>{pointerFixture.hold=true;});
  const logout=await app.evaluate(()=>chrome.runtime.sendMessage({
    channel:'redown-basic-v1',api:1,op:'auth.logout',input:{provider:'dropbox'}
  }));
  assert.equal(logout.ok,true);
  const count=writes();
  await keyClick(second,second.locator('#source'),'Ctrl+Shift+Click');
  await delay(300);
  assert.equal(writes(),count);
  await sw.evaluate(()=>pointerFixture.flush());
  check('logout-with-held-refresh',{provider:'dropbox',furtherWrites:0});
  await open(app,'Key + Click');
  await appButton('Remove').click();
  await appButton('Edit').waitFor({state:'detached'});
  assert.equal((await config()).bindings.length,1);
  assert.deepEqual(await assignment(),before);
  check('remove-and-chrome-commands',{commands:before.map(({name,shortcut})=>({name,shortcut}))});
}
