import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {join} from 'node:path';

const styles=[
  {id:'ps2-era',name:'PS2 Era',duration:400,property:'filter',start:'brightness(1.2)'},
  {id:'soft-fade',name:'Soft Fade',duration:200},
  {id:'gentle-rise',name:'Gentle Rise',duration:250,property:'translate',start:'0px 5px'},
  {id:'soft-zoom',name:'Soft Zoom',duration:250,property:'scale',start:'0.96'},
  {id:'instant',name:'Instant',duration:0}
];
const digest=value=>createHash('sha256').update(value).digest('hex');

export async function testInstalledImageAppearance({context,sw,key,bytes,r2,target,directory,baseline=false}){
  const app=await context.newPage();
  app.setDefaultTimeout(12000);
  await app.addInitScript(()=>{
    const original=Element.prototype.animate;
    window.fixtureReveals=[];
    Element.prototype.animate=function(frames,options){
      const animation=original.call(this,frames,options);
      if(!(this instanceof HTMLImageElement)||frames[0]?.opacity!==0||options?.fill!=='none')return animation;
      const view=this.closest('.queue-image-dialog')?'history-viewer':
        this.closest('[data-gallery]')?'image-gallery':this.closest('[data-history-preview-image],.history-preview')?'history-card':'other';
      const data={view,ready:this.complete&&this.naturalWidth>0&&!this.hidden,
        duration:animation.effect.getComputedTiming().duration,first:animation.effect.getKeyframes()[0]};
      fixtureReveals.push(data);
      requestAnimationFrame(()=>{data.firstPaintOpacity=Number(getComputedStyle(this).opacity);});
      void animation.finished.then(()=>{data.finished=true;},()=>{data.cancelled=true;});
      return animation;
    };
  });
  const appUrl='chrome-extension://ajppphdiamdobknpamcheohmdbdbeoal/extension/app.html';
  await app.goto(appUrl);
  const select=app.getByLabel('Image Appearance',{exact:true});
  const filename=key.split('/').at(-1);
  const open=async view=>{
    if(!await app.locator('header nav [data-view="'+view+'"]').count())await app.locator('#header-more').click();
    await app.locator('header [data-view="'+view+'"]').click();
  };
  const getReveals=()=>app.evaluate(()=>fixtureReveals);
  const waitChosen=id=>app.waitForFunction(async id=>(await chrome.storage.local.get('aestheticImageAppearanceV1'))
    .aestheticImageAppearanceV1?.id===id,id);
  const enterHistory=async()=>{
    await open('history');
    const card=app.locator('[data-provider=cloudflare]').filter({hasText:filename});
    const preview=card.getByRole('button',{name:'Preview '+filename,exact:true});
    await card.scrollIntoViewIfNeeded();
    if(!await preview.count()){
      const media=card.locator('details').filter({has:app.getByText('Media',{exact:true})});
      if(await media.count()&&(await media.getAttribute('open'))===null)await media.locator('summary').click();
    }
    await preview.waitFor().catch(async error=>{
      error.message=(await card.innerText()).slice(0,800)+' '+error.message;
      throw error;
    });
    return {card,preview};
  };
  const openHistoryImage=async()=>{
    const {preview}=await enterHistory();
    await preview.click();
    const dialog=app.getByRole('dialog',{name:'History image preview'});
    return {image:dialog.locator('img.preview:not([hidden])'),close:()=>dialog.getByRole('button',{name:'Close',exact:true}).click()};
  };
  const openGallery=async(name=filename)=>{
    await open('explorer');
    const entry=app.locator('#files [data-index]').filter({hasText:name});
    await entry.dblclick();
    return {image:app.locator('[data-gallery] img.preview:not([hidden])'),close:()=>app.keyboard.press('Escape')};
  };
  const observations=[];
  async function observe(openImage,expected,view,{reduce=false,capture=false}={}){
    const sourceView=view;
    const prior=(await getReveals()).filter(row=>row.view===sourceView).length;
    const {image,close}=await openImage();
    await image.waitFor();
    const dimensions=await image.evaluate(async img=>{
      const material=await (await fetch(img.currentSrc)).arrayBuffer();
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',material)),
        byte=>byte.toString(16).padStart(2,'0')).join('');
      return {width:img.naturalWidth,height:img.naturalHeight,sha256:hash};
    });
    assert.equal(dimensions.sha256,digest(bytes));
    assert(dimensions.width>0&&dimensions.height>0);
    const records=(await getReveals()).filter(row=>row.view===sourceView);
    assert.equal(records.length-prior,expected.duration&&!reduce?1:0,sourceView+' '+expected.id);
    const record=records.at(-1);
    if(expected.duration&&!reduce){
      assert.equal(record.duration,expected.duration);
      assert.equal(record.first.opacity,'0');
      assert.equal(record.ready,true);
      if(expected.property)assert.equal(record.first[expected.property],expected.start);
      await app.waitForFunction(view=>fixtureReveals.filter(row=>row.view===view).at(-1)?.finished,sourceView);
    }
    assert.equal(await image.evaluate(img=>getComputedStyle(img).opacity),'1');
    if(capture)await app.screenshot({path:join(directory,sourceView+'-'+expected.id+'.png')});
    observations.push({view:sourceView,id:expected.id,reducedMotion:reduce,duration:expected.duration&&!reduce?record.duration:0,
      ...(expected.duration&&!reduce?{firstPaint:(await getReveals()).filter(row=>row.view===sourceView).at(-1).firstPaintOpacity}:{}),
      ...dimensions});
    await close();
  }

  await open('settings');
  if(baseline){
    assert.equal(await select.count(),0);
    const expectation={id:'baseline-no-reveal',duration:0};
    await observe(openHistoryImage,expectation,'history-viewer',{capture:true});
    await observe(openGallery,expectation,'image-gallery',{capture:true});
    return {names:[],observations};
  }
  await select.waitFor();
  const names=await select.locator('option').allTextContents();
  assert.deepEqual(names,styles.map(style=>style.name));
  assert.equal(await select.inputValue(),'ps2-era');
  for(const expected of styles){
    if(expected.id!=='ps2-era'){
      await open('settings');
      await select.selectOption(expected.id);
      await waitChosen(expected.id);
    }
    await observe(openHistoryImage,expected,'history-viewer',{capture:expected.id==='ps2-era'});
    await observe(openGallery,expected,'image-gallery',{capture:expected.id==='ps2-era'});
  }

  await open('settings');
  await select.selectOption('soft-zoom');
  await waitChosen('soft-zoom');
  await app.locator('#appearance').selectOption('standard');
  await app.reload();
  await open('settings');
  assert.equal(await select.inputValue(),'soft-zoom');
  assert.equal(await app.locator('#appearance').inputValue(),'standard');
  await app.emulateMedia({reducedMotion:'reduce'});
  await observe(openHistoryImage,styles[3],'history-viewer',{reduce:true});
  await observe(openGallery,styles[3],'image-gallery',{reduce:true});
  await app.emulateMedia({reducedMotion:'no-preference'});

  await open('settings');
  await select.selectOption('ps2-era');
  await waitChosen('ps2-era');
  // Add disposable, independently persisted R2 objects for the load/scroll
  // controls. Only the original history item was published by a gesture.
  const objects=await Promise.all(Array.from({length:25},(_,index)=>{
    const name=target.prefix+'appearance-'+String(index).padStart(2,'0')+'.png';
    return r2.put(name,bytes,{httpMetadata:{contentType:'image/png'}}).then(object=>({key:object.key,
      size:object.size,etag:object.etag,version:object.version}));
  }));
  await r2.put(target.prefix+'000-appearance-broken.png',new Uint8Array([1,2,3]),{httpMetadata:{contentType:'image/png'}});
  const retained=await sw.evaluate(async({target,objects})=>{
    const destination={...target,provider:'cloudflare-r2'};
    return Promise.all(objects.map((object,index)=>click2cloud.current.recordRemoteResult({
      operationId:'appearance-fixture-'+index,kind:'save',state:'verified',proofKind:'independent-head-version-size',
      destination,receipt:{...object,destination,savedFileMetadata:{httpMetadata:{contentType:'image/png'}}}
    })));
  },{objects,target});
  await app.evaluate(async rows=>{
    const {createHistoryStore}=await import('/src/queue/store.mjs');
    const {currentReceipt}=await import('/src/queue/receipts.mjs');
    await createHistoryStore().reconcile(rows.flatMap(row=>currentReceipt(row)));
  },retained);
  await open('explorer');
  await app.getByRole('button',{name:'Refresh',exact:true}).click();
  const broken=app.locator('#files [data-index]').filter({hasText:'000-appearance-broken.png'});
  await broken.dblclick();
  await app.locator('#preview-error:not([hidden])').waitFor();
  assert.equal(await app.locator('[data-gallery] img.preview').isHidden(),true);
  await app.keyboard.press('Escape');

  await open('history');
  const rendered=app.locator('[data-record-id^="r2:appearance-fixture"]');
  await rendered.first().waitFor();
  const measurement=await app.evaluate(async()=>{
    const main=document.querySelector('#main'),gaps=[];
    let peak=0,at=performance.now();
    for(let index=0;index<40;index++){
      if(index%10===0)main.scrollTop=index%20?main.scrollHeight:0;
      await new Promise(requestAnimationFrame);
      const now=performance.now();gaps.push(now-at);at=now;
      peak=Math.max(peak,document.getAnimations().filter(animation=>animation.effect?.target instanceof HTMLImageElement).length);
    }
    return {peak,cardReveals:fixtureReveals.filter(row=>row.view==='history-card').length,
      sampleCount:gaps.length,maxFrameGapMs:Math.round(Math.max(...gaps))};
  });
  assert(measurement.peak<=6&&measurement.cardReveals>0,JSON.stringify(measurement));
  return {names,observations,persistedAfterShelfReload:true,themeChanged:'Remote V1',
    brokenImageReported:true,syntheticReadOnlyRows:25,measurement};
}
