// Real Chromium pointer events, with a modeled baseline Remotes refresh and
// the production replacement helper. No installed extension or live OAuth.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const source=(await readFile(new URL('../extension/replace-remotes.mjs',import.meta.url),'utf8')).replace('export function','function');
const browser=await chromium.launch({executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium',headless:true});
try {
 for(const mode of ['baseline','candidate']){
  const page=await browser.newPage();
  await page.setContent('<main id="main"></main>');
  await page.addScriptTag({content:source+`
   const markup=n=>'<section class="remotes-page"><h1>Remotes</h1><div id="basic-provider-slot"></div><p id="tail">'+n+'</p></section>';
   const main=document.querySelector('main'),stack=document.createElement('div');
   stack.className='remote-providers';
   stack.innerHTML=['google','dropbox','onedrive'].map(id=>'<button data-provider="'+id+'">Connect '+id+'</button>').join('');
   const calls=[];
   for(const b of stack.querySelectorAll('button'))b.onclick=()=>calls.push(b.dataset.provider);
   if(!replaceRemotesMarkup(main,markup(0)))throw Error('fresh mount must be requested');
   main.querySelector('#basic-provider-slot').replaceWith(stack);
   let removed=0;
   const watch=new MutationObserver(records=>{for(const r of records)for(const n of r.removedNodes)if(n===stack||n.contains?.(stack))removed++});
   watch.observe(main,{childList:true,subtree:true});
   window.refresh=(mode,n)=>{
    const active=document.activeElement;
    if(mode==='baseline'){
     main.innerHTML=markup(n);main.querySelector('#basic-provider-slot').replaceWith(stack);
     active?.focus({preventScroll:true});
    }else if(replaceRemotesMarkup(main,markup(n)))throw Error('unexpected remount');
   };
   window.result=()=>({calls,removed,tail:document.querySelector('#tail').textContent,active:document.activeElement?.dataset.provider});
  `});
  let n=0;
  for(const id of ['google','dropbox','onedrive']){
   const box=await page.locator('[data-provider='+id+']').boundingBox();
   await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
   await page.mouse.down();
   await page.evaluate(([mode,n])=>refresh(mode,n),[mode,++n]);
   await page.mouse.up();
  }
  const result=await page.evaluate(()=>window.result());
  assert.deepEqual(result.calls,mode==='baseline'?[]:['google','dropbox','onedrive']);
  assert.equal(result.removed,mode==='baseline'?3:0);
  assert.equal(result.tail,'3');
  assert.equal(result.active,'onedrive');
  console.log(mode,JSON.stringify(result));
  await page.close();
 }
} finally {await browser.close();}
