// JSON-lines in-process adapter. No TCP listener, credentials or hard-coded grants.
// A trusted host module exports createSession(): {api, actor}; it owns consent/persistence/Chrome.
import {createInterface} from 'node:readline';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const help=`Usage
  node scripts/agent-client.mjs <trusted-host.mjs>              Read JSON-lines requests on stdin.
  node scripts/agent-client.mjs <trusted-host.mjs> --method <name> --params-file <params.json>
  node scripts/agent-client.mjs --help

The trusted host supplies account permissions and confirmation. Portable menu methods are
exportMenuManifest, previewMenuManifest, inspectManifestBindings, provisionMenuManifest,
commitMenuManifest, getMenuManifestDraft, discardMenuManifest and undoMenuManifest.
See docs/api/API-COMMAND-REFERENCE.md for exact input fields and recovery receipts.`;
const [host,...args]=process.argv.slice(2);
if(!host||['--help','-h'].includes(host)){console.log(help);process.exit(host?0:2);}
if(args.length&&!(args.length===4&&args[0]==='--method'&&args[2]==='--params-file')){
 console.error(help);process.exit(2);
}
const {api,actor}=await (await import(pathToFileURL(host))).createSession();
async function run(request){
 try{
  const data=await api.invoke(request,actor);
  const text=JSON.stringify({ok:data?.state==='completed',data});
  console.log(text.length<=262144?text:JSON.stringify({ok:false,code:'RESPONSE_TOO_LARGE'}));
 }catch(error){
  console.log(JSON.stringify({ok:false,code:/^[A-Z_]+$/.test(error.code)?error.code:'REQUEST_FAILED'}));
 }
}
if(args.length){
 const params=JSON.parse(await readFile(args[3],'utf8'));
 await run({version:'3+1.1',method:args[1],params});
}else for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
 if(Buffer.byteLength(line)>65536){console.log(JSON.stringify({ok:false,code:'REQUEST_TOO_LARGE'}));continue;}
 let request;
 try{request=JSON.parse(line);}catch{console.log(JSON.stringify({ok:false,code:'REQUEST_FAILED'}));continue;}
 await run(request);
}
