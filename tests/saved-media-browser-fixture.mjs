import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

const fixture = path => new URL('./fixtures/saved-media/'+path, import.meta.url);
const manifest = JSON.parse(await readFile(fixture('manifest.json'), 'utf8'));
export async function playbackSources() {
 const sources = {};
 for (const [filename, entry] of Object.entries(manifest)) {
  const bytes = await readFile(fixture(entry.source));
  assert.equal(bytes.length, entry.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256);
  sources[filename] = {bytes,type:entry.type,context:filename.endsWith('.mp3')?'link':'video'};
 }
 sources['damaged.mp4'] = {bytes:Buffer.from('truncated MP4 without a movie header'),type:'video/mp4',context:'video'};
 const wave=Buffer.alloc(44+800);
 wave.write('RIFF',0);wave.writeUInt32LE(wave.length-8,4);wave.write('WAVEfmt ',8);
 wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22);
 wave.writeUInt32LE(8000,24);wave.writeUInt32LE(8000,28);wave.writeUInt16LE(1,32);wave.writeUInt16LE(8,34);
 wave.write('data',36);wave.writeUInt32LE(800,40);
 for(let i=44;i<wave.length;i++)wave[i]=128+Math.round(60*Math.sin((i-44)*2*Math.PI*580/8000));
 sources['deferred.wav'] = {bytes:wave,type:'audio/wav',context:'link'};
 return sources;
}

async function assertPlayback(page, entry, filename) {
 const dialog = page.getByRole('dialog', {name:filename,exact:true});
 const audio = filename.endsWith('.mp3');
 const media = dialog.locator(audio?'audio':'video');
 const outcome = await page.waitForFunction(() => {
  const root = document.querySelector('[data-saved-media]');
  const node = root?.querySelector('video,audio');
  const issue = root?.querySelector('[data-media-status][role=alert]');
  return issue?.dataset.code || (node?.readyState>=1 && 'metadata');
 }, null, {timeout:12000});
 assert.equal(await outcome.jsonValue(), 'metadata', filename);
 assert.equal(await dialog.locator(audio?'video':'audio').count(),0);
 assert(await dialog.getByRole('button',{name:'Download',exact:true}).isEnabled());

 const observations = await media.evaluate(async (node, isAudio) => {
  const observed = {tag:node.localName,duration:node.duration,pausedBeforePlay:node.paused,
   initialTime:node.currentTime,controls:node.controls,autoplay:node.autoplay,blobURL:node.src.startsWith('blob:')};
  let audioContext, analyser, samples, timeout;
  const deadline = new Promise((_,reject)=>{
   timeout=setTimeout(()=>reject(Error('Media playback or seek did not complete')),8000);
  });
  const bounded=promise=>Promise.race([promise,deadline]);
  try {
   if (isAudio) {
    audioContext = new AudioContext();
    analyser = audioContext.createAnalyser();
    samples = new Float32Array(analyser.fftSize);
    audioContext.createMediaElementSource(node).connect(analyser).connect(audioContext.destination);
    await bounded(audioContext.resume());
   }
   const frame = !isAudio && new Promise(resolve => node.requestVideoFrameCallback((_, data) =>
    resolve({frames:data.presentedFrames,width:data.width,height:data.height})));
   await bounded(node.play());
   if (frame) observed.frame = await bounded(frame);
   while (node.currentTime < 0.25) await bounded(new Promise(resolve => setTimeout(resolve,20)));
   observed.advancedTo = node.currentTime;
   if (analyser) {
    analyser.getFloatTimeDomainData(samples);
    observed.audioRms = Math.sqrt(samples.reduce((sum, sample) => sum+sample*sample,0)/samples.length);
   }
   node.pause();
   observed.paused = node.paused;
   const seeked = new Promise(resolve => node.addEventListener('seeked',resolve,{once:true}));
   node.currentTime = 1.2;
   await bounded(seeked);
   observed.seekedTo = node.currentTime;
   return observed;
  } finally {
   clearTimeout(timeout);
   node.pause();
   await audioContext?.close();
  }
 }, audio, {timeout:10000});
 assert(observations.pausedBeforePlay && observations.initialTime===0 && observations.paused);
 assert(observations.controls && !observations.autoplay && observations.blobURL);
 assert(Math.abs(observations.duration-entry.duration)<0.12, JSON.stringify(observations));
 assert(observations.advancedTo>=0.25 && Math.abs(observations.seekedTo-1.2)<0.04);
 if (audio) assert(observations.audioRms>0.01,JSON.stringify(observations));
 else {
  assert(observations.frame.frames>0 && observations.frame.width===320 && observations.frame.height===240);
  if (filename==='pattern.mp4') observations.fullscreen = await media.evaluate(async node => {
   if (!document.fullscreenEnabled || !node.requestFullscreen) return 'unsupported';
   await node.requestFullscreen();
   const active = document.fullscreenElement===node;
   await document.exitFullscreen();
   if (!active) throw Error('Chromium did not enter media fullscreen');
   return 'verified';
  });
 }
 return {dialog,media,observations};
}

export async function runPlayback({page,files,mode,prefix,save,readback,readFault,replace,counts}) {
 const saved = new Map();
 for (const filename of files) {
  const record = await save(filename);
  assert.equal(record.receipt.key,prefix+filename);
  const proof = await readback(record,filename);
  assert(proof.expected,filename);
  assert.equal(proof.size,record.receipt.size);
  if (manifest[filename]) {
   assert.equal(proof.sha256,manifest[filename].sha256);
   assert.equal(proof.size,manifest[filename].bytes);
  }
  saved.set(filename,{record,proof});
 }
 const reported = [];
 await page.evaluate(() => {
  const files = new Map();
  window.hasFixtureDownload = name => files.has(name);
  window.reopenedDownload = async name => {
   const file = files.get(name), bytes = await file.arrayBuffer();
   const sha = await crypto.subtle.digest('SHA-256',bytes);
   return {bytes:file.size,sha256:Array.from(new Uint8Array(sha),n=>n.toString(16).padStart(2,'0')).join('')};
  };
  window.showSaveFilePicker = async ({suggestedName}) => ({
   async createWritable() {
    const parts = [];
    return {write:async bytes=>parts.push(bytes),close:async()=>files.set(suggestedName,new File(parts,suggestedName)),abort:async()=>{}};
   },
   getFile:async()=>files.get(suggestedName)
  });
 });
 const historyButton = page.getByRole('button',{name:'History',exact:true});
 const historyPlay = filename => page.locator('#main').getByRole('button',{name:'Play '+filename,exact:true});
 await historyButton.click();
 for (const [filename, entry] of Object.entries(manifest)) {
  if (!saved.has(filename)) continue;
  await historyPlay(filename).click();
  const {dialog,media,observations} = await assertPlayback(page,entry,filename);
  if (filename==='pattern.mp4') {
   await dialog.getByRole('button',{name:'Download',exact:true}).click();
   await page.waitForFunction(name=>window.hasFixtureDownload(name),filename);
   assert.deepEqual(await page.evaluate(name=>window.reopenedDownload(name),filename),{bytes:entry.bytes,sha256:entry.sha256});
  }
  const url = await media.evaluate(node=>node.src);
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  assert.equal(await page.locator('[data-saved-media] video,[data-saved-media] audio').count(),0);
  assert.equal(await page.evaluate(blob=>fetch(blob).then(()=>false,()=>true),url),true);
  const {record,proof} = saved.get(filename);
  reported.push({filename,mode,codec:entry.codec,operationId:record.operationId,key:record.receipt.key,
   bytes:proof.size,sha256:proof.sha256,history:observations});
 }
 const operation = saved.get('pattern.mp4').record.operationId;
 const playFile = filename => page.locator('[data-play-file]').and(page.getByRole('button',{name:'Play '+filename,exact:true}));
 async function verifyExplorer() {
  await page.locator(`[data-operation="${operation}"]`).getByRole('button',{name:'GO TO',exact:true}).click();
  for (const [filename, entry] of Object.entries(manifest)) {
   await playFile(filename).click();
   const {dialog,media,observations} = await assertPlayback(page,entry,filename);
   const url = await media.evaluate(node=>node.src);
   await page.keyboard.press('Escape');
   assert.equal(await dialog.isVisible(),false);
   assert.equal(await page.evaluate(blob=>fetch(blob).then(()=>false,()=>true),url),true);
   reported.find(row=>row.filename===filename).explorer=observations;
  }
 }
 if (mode!=='simple') {await verifyExplorer();return {reported};}

 await historyPlay('damaged.mp4').click();
 const damaged = page.getByRole('dialog',{name:'damaged.mp4'});
 assert.match(await damaged.getByRole('alert').textContent(),/could not (open|decode)/);
 assert(await damaged.getByRole('button',{name:'Download',exact:true}).isEnabled());
 await damaged.getByRole('button',{name:'Close',exact:true}).click();
 for (const filename of ['picture.png','ordinary.txt','deferred.wav'])
  assert.equal(await historyPlay(filename).count(),0);
 readFault('full');
 await historyPlay('pattern.mp4').click();
 const full = await assertPlayback(page,manifest['pattern.mp4'],'pattern.mp4');
 await full.dialog.getByRole('button',{name:'Close',exact:true}).click();
 const negative = [];
 for (const [fault,code] of [['partial','RANGE_RESPONSE_INVALID'],['denied','HTTP_403'],
  ['offline','HTTP_503']]) {
  readFault(fault);
  await historyPlay('pattern.mp4').click();
  const dialog = page.getByRole('dialog',{name:'pattern.mp4'});
  const actual = await dialog.getByRole('alert').getAttribute('data-code');
  if (fault==='offline') assert.match(actual,/HTTP_503|UPSTREAM_UNAVAILABLE/);
  else assert.equal(actual,code);
  assert.equal(await dialog.locator('video').count(),0);
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  negative.push({fault,code:actual});
 }
 readFault(null);
 const offline = page.getByRole('dialog',{name:'pattern.mp4'});
 await page.context().setOffline(true);
 try {
  await historyPlay('pattern.mp4').click();
  const code=await offline.getByRole('alert').getAttribute('data-code');
  assert.match(code,/^(RESULT_LOOKUP_FAILED|TRANSIENT_API_FAILURE|ENGINE_READ_TIMEOUT)$/);
  assert.equal(await offline.locator('video').count(),0);
  negative.push({fault:'browser-offline',code});
  await offline.getByRole('button',{name:'Close',exact:true}).click();
 } finally {
  await page.context().setOffline(false);
 }
 await verifyExplorer();
 await page.locator('#files [data-index]').filter({hasText:'pattern.webm'}).click({button:'right'});
 await page.locator('#context').getByRole('menuitem',{name:'Preview',exact:true}).click();
 const fromMenu = await assertPlayback(page,manifest['pattern.webm'],'pattern.webm');
 await fromMenu.dialog.getByRole('button',{name:'Close',exact:true}).click();
 const image = page.locator('#files [data-index]').filter({hasText:'picture.png'});
 await image.dblclick();
 await page.getByRole('dialog').locator('img.preview:not([hidden])').waitFor();
 await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click();
 await page.locator('#files [data-index]').filter({hasText:'ordinary.txt'}).dblclick();
 await page.getByText('Ordinary file from a signed redirect',{exact:false}).last().waitFor();
 await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click();
 await page.locator('#files [data-index]').filter({hasText:'deferred.wav'}).dblclick();
 await page.getByRole('dialog').getByText('Inline preview unavailable for this type.').waitFor();
 await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click();

 readFault('hold');
 const readsBefore = counts().rangedReads;
 await playFile('pattern.mp4').click();
 await counts().waitForRange(readsBefore+1);
 const ordinary = await save('parallel.txt');
 const ordinaryProof = await readback(ordinary,'parallel.txt');
 assert(ordinaryProof.expected);
 const held = page.getByRole('dialog',{name:'pattern.mp4'});
 assert.equal(await held.locator('video').count(),0,'The media read should still be held');
 await held.getByRole('button',{name:'Close',exact:true}).click();
 readFault(null);
 await playFile('tone.mp3').click();
 const next = await assertPlayback(page,manifest['tone.mp3'],'tone.mp3');
 assert.equal(await page.locator('[data-saved-media] video').count(),0);
 await next.dialog.getByRole('button',{name:'Close',exact:true}).click();

 await playFile('pattern.webm').click();
 const disconnected = await assertPlayback(page,manifest['pattern.webm'],'pattern.webm');
 const disconnectedUrl = await disconnected.media.evaluate(node=>node.src);
 const signout = await page.evaluate(()=>chrome.runtime.sendMessage({channel:'engine',version:'3+1.1',method:'disconnect',params:{}}));
 assert.equal(signout.state,'completed');
 await disconnected.dialog.waitFor({state:'hidden'});
 assert.equal(await page.evaluate(blob=>fetch(blob).then(()=>false,()=>true),disconnectedUrl),true);
 await page.getByRole('button',{name:'Remotes',exact:true}).click();
 await page.evaluate(()=>{bootFixture.loginResponse=null;});
 await page.locator('#login').click();
 await page.waitForFunction(()=>bootFixture.loginResponse?.data?.state==='CONNECTED');

 await historyButton.click();
 await replace(prefix+'pattern.mp4');
 await historyPlay('pattern.mp4').click();
 const alert = page.getByRole('dialog',{name:'pattern.mp4'}).getByRole('alert');
 assert.equal(await alert.getAttribute('data-code'),'RESULT_CHANGED');
 assert.equal(await page.locator('[data-saved-media] video').count(),0);
 await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click();
 negative.push({fault:'replaced-saved-object',code:'RESULT_CHANGED'});
 readFault('expired');
 await historyPlay('pattern.webm').click();
 const expired = page.getByRole('dialog',{name:'pattern.webm'});
 const expiredCode = await expired.getByRole('alert').getAttribute('data-code');
 assert.match(expiredCode,/^(HTTP_401|TOKEN_EXPIRED|REAUTH_REQUIRED|AUTH_REQUIRED)$/);
 assert.equal(await expired.locator('video').count(),0);
 await expired.getByRole('button',{name:'Close',exact:true}).click();
 negative.push({fault:'expired',code:expiredCode});
 return {reported,negative,damageRejected:true,repeatedOpenClose:true,staleReadCancelled:true,
  imagePreview:true,ordinaryPreview:true,downloadReopened:true,streamFallback200:true,
  explorerContextPreview:true,disconnectedPlayerReleased:true,deferredWaveRejected:true,
  parallelSave:{key:ordinary.receipt.key,bytes:ordinaryProof.size,sha256:ordinaryProof.sha256}};
}
