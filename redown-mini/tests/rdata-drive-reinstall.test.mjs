import test from 'node:test';
import assert from 'node:assert/strict';
import {createGoogle,scope} from '../src/google.mjs';
import {controller} from '../src/rdata/controller.mjs';
import {createEnrollment,available} from '../src/rdata/accounting.mjs';
import {createStoryRegistry} from '../src/rdata/story-codec.mjs';
import {driveReplica} from '../src/rdata/replicas.mjs';

const codec=createStoryRegistry();
const pool='google:screenshot';
const rootFolder=(id='folder',legacy=false)=>({id,name:legacy?'ReDown':'redown',
  mimeType:'application/vnd.google-apps.folder',parents:['rootId'],trashed:false,
  appProperties:legacy?{redown:'redown-managed-folder-v1'}:{redownDestination:'v1'},capabilities:{canAddChildren:true}});
const time=()=>new Date(Date.now()+1000).toUTCString();

// Contract fixture: v3 metadata has no HTTP ETag; v2 exposes a quoted
// validator, and stale If-Match is rejected. No network or real account.
function drive({folders=[rootFolder()],initial,etag=true,duplicate=false}={}) {
  let file=initial && {id:'ledger',parent:folders.at(-1).id,bytes:codec.encode(initial),version:1};
  let creates=0,updates=0,conflict=false,changeDuringRead=false;
  const calls=[];
  const headers=()=>({date:time()});
  const json=(value,status=200)=>Response.json(value,{status,headers:headers()});
  const marker=()=>({redownLedger:'v1'});
  const metadata=()=>({id:file.id,name:'rdata.json',parents:[file.parent],appProperties:marker(),
    trashed:false,version:String(file.version),size:String(file.bytes.length)});
  const tag=()=>'"v'+file.version+'"';
  async function request(url,opts={}) {
    const u=new URL(url,'https://www.googleapis.com');
    const method=opts.method??'GET',q=u.searchParams.get('q')??'';
    calls.push({path:u.pathname,method,q,tag:opts.headers?.['If-Match']});
    if(u.pathname==='/drive/v3/about') return json({user:{permissionId:'account'}});
    if(u.pathname==='/drive/v3/files' && method==='GET') {
      if(q.includes('mimeType')) return json({files:folders});
      assert.match(q,/name='rdata.json'/);
      const found=file && q.includes("'"+file.parent+"' in parents")?[metadata()]:[];
      return json({files:duplicate&&found.length?[...found,{...metadata(),id:'duplicate'}]:found});
    }
    if(u.pathname==='/drive/v3/files/generateIds') return json({ids:['new-folder']});
    if(u.pathname==='/drive/v3/files' && method==='POST') {
      const info=JSON.parse(opts.body);folders.push({...rootFolder(info.id),appProperties:info.appProperties});
      return json({id:info.id});
    }
    if(u.pathname==='/upload/drive/v3/files' && method==='POST') {
      creates++;
      const body=await opts.body.text(),boundary=body.split('\r\n')[0];
      const parts=body.split(boundary);
      const parsePart=s=>s.slice(s.indexOf('\r\n\r\n')+4).trimEnd();
      const info=JSON.parse(parsePart(parts[1]));
      assert.deepEqual(info.appProperties,marker());
      // Canonical codec tolerates trailing newline/whitespace.
      file={id:'ledger',parent:info.parents[0],bytes:new TextEncoder().encode(parsePart(parts[2])),version:1};
      return json({id:file.id});
    }
    if(u.pathname==='/drive/v2/files/ledger') {
      assert.ok(file);
      const result=json({id:file.id,version:String(file.version),...(etag&&{etag:tag()})});
      if(conflict) {file.version++;conflict=false;}
      return result;
    }
    if(u.pathname==='/upload/drive/v2/files/ledger' && method==='PUT') {
      assert.ok(opts.headers['If-Match']);
      if(opts.headers['If-Match']!==tag()) return json({error:{code:412}},412);
      file.bytes=Uint8Array.from(opts.body);file.version++;updates++;
      return json({id:file.id});
    }
    if(u.pathname==='/drive/v3/files/ledger' && file) {
      if(u.searchParams.get('alt')==='media') {
        const result=new Response(file.bytes,{headers:headers()});
        if(changeDuringRead){file.version++;changeDuringRead=false;}
        return result;
      }
      return json(metadata());
    }
    const folder=folders.find(f=>u.pathname==='/drive/v3/files/'+f.id);
    if(folder) return json(folder);
    assert.fail('unexpected request '+method+' '+url);
  }
  return {request,calls,record:()=>file&&codec.decode(file.bytes).record,
    counts:()=>({creates,updates}),conflict:()=>{conflict=true},changeDuringRead:()=>{changeDuringRead=true}};
}
function local(remote,reports=[]) {
  let state,tail=Promise.resolve(),values={};
  const storage={get:async key=>({[key]:structuredClone(values[key])}),
    set:async v=>Object.assign(values,structuredClone(v))};
  const google=createGoogle({registration:{client_id:'same-app',scopes:[scope]},storage,
    identity:{getAuthToken:async()=>({token:'fixture',grantedScopes:[scope]})},request:remote.request});
  const allowance=controller({providers:[google],storage,notify(){},access:async()=>'free',
    report:r=>reports.push(r),commit:fn=>{
      const next=tail.then(()=>{const result=fn(structuredClone(state));state=structuredClone(result.state);return result;});
      tail=next.catch(()=>{});return next;
    }});
  return {google,allowance,state:()=>state};
}
async function drain(a){for(let i=0;i<4;i++)await a.schedule();}
function record(remaining=6){
  const r=createEnrollment('old-account','2026-12-01T00:00:00.000Z');
  // Relative anchor keeps future executions within the valid allowance period.
  const now=new Date(Date.now()-86400000).toISOString();
  const current=createEnrollment(r.enrollment,now);
  current.pools[pool].remaining=remaining;return current;
}
test('new Drive ledger is created, updated without v3 ETag, and recovered after total local uninstall',async()=>{
  const remote=drive({folders:[]});
  const first=local(remote);
  await first.google.connect();
  await drain(first.allowance);
  assert.equal(remote.record().pools[pool].remaining,10);
  await first.allowance.reservePlan([{provider:'google',id:'save-1'}],'screenshot');
  await first.allowance.finish({id:'save-1',state:'complete'});
  await drain(first.allowance);
  assert.equal(remote.record().pools[pool].remaining,9,'remote must persist actual usage');
  assert.equal(remote.counts().creates,1);
  assert.ok(remote.counts().updates>=1);
  const second=local(remote); // fresh storage, new adapter and ledger, same OAuth identity/account
  await second.google.connect();
  const recovered=await second.allowance.snapshot();
  assert.equal(recovered.pools[pool].available,9);
  assert.equal(recovered.provisional,false);
  assert.equal(second.state().record.enrollment,first.state().record.enrollment);
  await drain(second.allowance);
  assert.equal(remote.counts().creates,1);
  assert.equal(remote.record().pools[pool].remaining,9);
});
test('two authorized managed folders recover the unique existing ledger without changing save destination',async()=>{
  const remote=drive({folders:[rootFolder('new'),rootFolder('old',true)],initial:record()});
  const reinstall=local(remote);await reinstall.google.connect();
  const recovered=await reinstall.allowance.snapshot();
  assert.equal(recovered.pools[pool].available,6);
  assert.equal(reinstall.google.readiness()['redown-folder'],undefined);
  assert.equal(remote.counts().creates,0);
});
test('stale version cannot overwrite newer remote data; 412 remains a failed sync',async()=>{
  const remote=drive({initial:record()});const install=local(remote);
  await install.google.connect();
  const copy=await install.google.replica(async()=>{});
  remote.conflict();
  const changed=record(4);
  await assert.rejects(copy.write(codec.encode(changed)),/GOOGLE_HTTP_REJECTED/);
  assert.equal(remote.record().pools[pool].remaining,6);
  assert.equal(remote.counts().updates,0);
});
test('missing validators do not block reading or authorize unconditional writes',async()=>{
  const remote=drive({initial:record(),etag:false});const install=local(remote);
  await install.google.connect();
  const copy=await install.google.replica(async()=>{});
  assert.equal(codec.decode(copy.bytes).record.pools[pool].remaining,6);
  await assert.rejects(copy.write(codec.encode(record(4))),/REPLICA_UNVERIFIED/);
  assert.equal(remote.counts().updates,0);
});
test('metadata version changes during download are rejected rather than merged as fresh evidence',async()=>{
  const remote=drive({initial:record()});const install=local(remote);
  await install.google.connect();remote.changeDuringRead();
  await assert.rejects(install.google.replica(async()=>{}),/REPLICA_UNVERIFIED/);
  assert.equal(remote.counts().updates,0);
});
test('ambiguous ledger names remain protected from download/creation/overwrite',async()=>{
  const remote=drive({initial:record(),duplicate:true});const reports=[];
  const install=local(remote,reports);await install.google.connect();
  await install.allowance.schedule();
  assert.equal(install.state().provisional,true);
  assert.equal(remote.counts().creates,0);
  assert.equal(remote.counts().updates,0);
  assert.ok(reports.some(r=>r.stage==='replica-read'));
  assert.ok(!remote.calls.some(c=>c.path==='/drive/v3/files/ledger'));
});
test('newly discovered existing file prevents creation after an empty list',async()=>{
  let exists=false,writes=0;
  const response=value=>Response.json(value,{headers:{date:time()}});
  const copy=await driveReplica('account','folder',async(path,opts)=>{
    if(opts?.method){writes++;return response({id:'new'})}
    return response({files:exists?[{id:'old'}]:[]});
  });
  exists=true;
  await assert.rejects(copy.write(codec.encode(record())),/REPLICA_UNVERIFIED/);
  assert.equal(writes,0);
});
test('connected fresh snapshot waits for recovery instead of briefly publishing a reset counter',async()=>{
  let state,release,readStarted,online=true;
  const entered=new Promise(resolve=>{readStarted=resolve});
  const wait=new Promise(resolve=>{release=resolve});
  const old=record(3);
  const a=controller({providers:[{status:()=>({state:online?'connected':'disconnected'}),async replica(){
    readStarted();await wait;
    return {key:'g',id:'ledger',bytes:codec.encode(old),time:new Date(Date.now()+1000).toISOString(),
      write:async()=> 'ledger'};
  }}],storage:{get:async()=>({})},access:async()=>'free',notify(){},
    commit:async fn=>{const result=fn(structuredClone(state));state=structuredClone(result.state);return result;}});
  const recovery=a.snapshot();let completed=false;
  recovery.then(()=>{completed=true});
  await entered;
  assert.equal(completed,false);
  release();
  assert.equal((await recovery).pools[pool].available,3);
  online=false;
});
