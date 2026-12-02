import assert from 'node:assert/strict';
import test from 'node:test';
import {createAestheticHost,AESTHETIC_PREFERENCE_KEY} from '../src/aesthetic/host.mjs';
import {createImageReveal,IMAGE_APPEARANCE_PREFERENCE_KEY} from '../src/aesthetic/image-appearance.mjs';

const image=(url='blob:ready')=>{
  const animations=[];
  return {isConnected:true,complete:true,naturalWidth:60,currentSrc:url,animations,
    animate(frames,options){
      let finish;
      const result={frames,options,cancelled:false,finished:new Promise(resolve=>{finish=resolve;}),
        cancel(){this.cancelled=true;finish();}};
      animations.push(result);
      return result;
    }};
};
test('image appearance persists validated choices independently and fails open on storage faults',async()=>{
  const values={[AESTHETIC_PREFERENCE_KEY]:{schemaVersion:1,id:'standard'}};
  let storageFault,reads=0;
  const storage={get:async()=>{reads++;if(storageFault==='read')throw Error();return values;},
    set:async patch=>{if(storageFault==='write')throw Error();Object.assign(values,patch);}};
  const host=createAestheticHost({storage});
  const duringRead=image();
  host.revealImage(duringRead);
  assert.equal(duringRead.animations.length,0);
  await host.restore();
  assert.equal(host.getImageAppearance(),'ps2-era');
  assert.equal(host.getActive().id,'standard');
  const sample=image();
  host.revealImage(sample);
  assert.equal(sample.animations[0].options.duration,400);
  assert.equal(sample.animations[0].frames[0].filter,'brightness(1.2)');
  assert.equal((await host.applyImageAppearance('unknown')).error,'IMAGE_APPEARANCE_UNAVAILABLE');
  assert.equal((await host.applyImageAppearance('gentle-rise')).error,null);
  assert.equal(values[IMAGE_APPEARANCE_PREFERENCE_KEY].id,'gentle-rise');
  assert.deepEqual(values[AESTHETIC_PREFERENCE_KEY],{schemaVersion:1,id:'standard'});
  const restored=createAestheticHost({storage});
  await restored.restore();
  assert.equal(restored.getImageAppearance(),'gentle-rise');
  assert.equal(reads,2);
  storageFault='write';
  assert.equal((await restored.applyImageAppearance('soft-fade')).error,'PREFERENCE_WRITE_FAILED');
  assert.equal(restored.getImageAppearance(),'gentle-rise');
  const still=image();
  restored.revealImage(still);
  assert.equal(still.animations.length,0);
  storageFault='read';
  await restored.restore();
  const failedRead=image();
  restored.revealImage(failedRead);
  assert.equal(failedRead.animations.length,0);
  storageFault=null;
  values[IMAGE_APPEARANCE_PREFERENCE_KEY]={schemaVersion:1,id:'removed'};
  await restored.restore();
  assert.equal(restored.getImageAppearance(),'ps2-era');
  assert.equal(values[IMAGE_APPEARANCE_PREFERENCE_KEY].id,'removed');
});

test('reveal bounds simultaneous effects, skips recycled images, and cancels for reduced motion',async()=>{
  let changed;
  const motion={matches:false,addEventListener:(_,fn)=>{changed=fn;}};
  const reveal=createImageReveal({ownerDocument:{defaultView:{matchMedia:()=>motion}}});
  const rows=Array.from({length:25},(_,index)=>image('blob:'+index));
  for(const [index,row] of rows.entries())reveal(row,'ps2-era','record:'+index);
  assert.equal(rows.filter(row=>row.animations.length).length,6);
  const recycled=image('blob:new');
  reveal(recycled,'soft-zoom','record:0');
  assert.equal(recycled.animations.length,0);
  motion.matches=true;changed();
  assert(rows.slice(0,6).every(row=>row.animations[0].cancelled));
  const reduced=image('blob:reduced');
  reveal(reduced,'soft-fade');
  assert.equal(reduced.animations.length,0);
  await Promise.resolve();
  motion.matches=false;
  reveal(reduced,'soft-fade');
  assert.equal(reduced.animations.length,0);
  const failed=image();
  failed.naturalWidth=0;
  reveal(failed,'soft-fade');
  assert.equal(failed.animations.length,0);
  const missingAnimation=image();
  delete missingAnimation.animate;
  assert.doesNotThrow(()=>reveal(missingAnimation,'ps2-era'));
});
