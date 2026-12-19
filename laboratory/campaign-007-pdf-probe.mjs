// Controlled PDF.js evaluation. Supply separately downloaded assets. No package change.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright-core';

if(!process.argv[2])throw Error('Pass the scratch directory containing pdf.min.mjs and pdf.worker.min.mjs');
const assets=resolve(process.argv[2]);

const data=pdfFixture(18);
const csp="script-src 'self'; object-src 'none'; connect-src 'self'; worker-src 'self'; base-uri 'none'";
const app=`import {getDocument,GlobalWorkerOptions,PDFDataRangeTransport} from '/pdf.min.mjs';
GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs';
window.evaluatePdf=async (path,total)=>{
 const ranges=[];
 class Ranges extends PDFDataRangeTransport {
  constructor(){super(total,null,true);}
  requestDataRange(begin,end){
   ranges.push([begin,end]);
   fetch(path,{headers:{range:'bytes='+begin+'-'+(end-1)}}).then(response=>{
    if(response.status!==206)throw Error('RANGE_FAILED');
    return response.arrayBuffer();
   }).then(data=>this.onDataRange(begin,new Uint8Array(data)));
  }
 }
 const task=getDocument({range:new Ranges(),rangeChunkSize:65_536,disableAutoFetch:true,disableStream:true,
  enableXfa:false,useWorkerFetch:false,useWasm:false,disableFontFace:true,useSystemFonts:false,stopAtErrors:true});
 try{
  const pdf=await task.promise,counts=[ranges.length],pages=[];
  const canvas=document.querySelector('canvas');
  for(const [position,scale] of [[1,1],[pdf.numPages,1],[1,1.5]]){
   const page=await pdf.getPage(position),viewport=page.getViewport({scale});
   canvas.width=Math.trunc(viewport.width);canvas.height=Math.trunc(viewport.height);
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   await page.render({canvas,viewport,annotationMode:0}).promise;
   const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   let ink=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]<60&&pixels[i+3]>200)ink++;
   pages.push({position,width:canvas.width,height:canvas.height,ink});
   counts.push(ranges.length);page.cleanup();
  }
  return {pageCount:pdf.numPages,pages,ranges,counts};
 }finally{await task.destroy();document.querySelector('canvas').width=0;}
};`;
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 try{
  if(path==='/')return res.writeHead(200,{'Content-Type':'text/html','Content-Security-Policy':csp})
    .end('<canvas></canvas><script type="module" src="/app.mjs"></script>');
  if(path==='/app.mjs')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(app);
  if(['/pdf.min.mjs','/pdf.worker.min.mjs'].includes(path))return res.writeHead(200,{'Content-Type':'text/javascript'})
    .end(await readFile(join(assets,path.slice(1))));
  if(path==='/sample'){
   const match=/^bytes=(\d+)-(\d+)$/.exec(req.headers.range??'');
   if(!match)return res.writeHead(400).end();
   const start=Number(match[1]),end=Number(match[2]);
   return res.writeHead(206,{'Content-Type':'application/octet-stream','Content-Range':`bytes ${start}-${end}/${data.length}`})
    .end(data.subarray(start,end+1));
  }
 }catch{}
 res.writeHead(404).end();
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium'});
try{
 const page=await browser.newPage({viewport:{width:320,height:620}}),errors=[],external=[],dialogs=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('request',request=>{if(!request.url().startsWith(origin+'/'))external.push(request.url());});
 page.on('dialog',async notice=>{dialogs.push(notice.message());await notice.dismiss();});
 await page.goto(origin);await page.waitForFunction(()=>typeof evaluatePdf==='function');
 const test=await page.evaluate(size=>evaluatePdf('/sample',size),data.length);
 assert.equal(test.pageCount,18);assert.equal(test.pages[1].position,18);
 assert(test.pages.every(page=>page.ink>20));assert.equal(test.pages[2].width,648);
 assert(test.ranges.every(([a,b])=>b-a<=65536));
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(dialogs,[]);
 assert.equal(await page.locator('canvas').evaluate(el=>el.width),0);
 console.log(JSON.stringify({csp,browser:browser.version(),state:'PASS',class:'controlled HTTP replay, no installed MV3 claim',
  fixtureBytes:data.length,bytesRequested:test.ranges.reduce((sum,[a,b])=>sum+b-a,0),
  bytesRequestedBeforeFirstRender:test.ranges.slice(0,test.counts[0]).reduce((sum,[a,b])=>sum+b-a,0),fixtureSHA256:createHash('sha256').update(data).digest('hex'),errors,external,dialogs,...test},null,2));
}finally{
 await browser.close();await new Promise(resolve=>server.close(resolve));
}
