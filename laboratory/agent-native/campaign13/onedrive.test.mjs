import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createOneDrive,clientId,scopes} from '../../../redown-mini/src/onedrive.mjs';
import {microsoftUploadURL} from '../../../redown-mini/src/onedrive-upload.mjs';
import {createOperations,journalKey} from '../../../redown-mini/src/operations.mjs';
import {createConfig} from '../../../redown-mini/src/config.mjs';
import {createApi} from '../../../redown-mini/src/api.mjs';
import {screenshotOutputs,menuProjection} from '../../../redown-mini/src/destinations.mjs';
import {convertManifest,recombineManifest,inspectManifest} from '../../../redown-mini/src/portable.mjs';

const extensionId='ajppphdiamdobknpamcheohmdbdbeoal';
const redirect='https://'+extensionId+'.chromiumapp.org/onedrive';
const chunk=16*320*1024;
function fixture() {
  const db={},f={db,account:'user',drive:'drive',root:'drive!root',windows:0,renewals:0,creates:0,
    final:0,ranges:[],reads:0,events:[],errors:[]};
  const storage=f.storage={get:async()=>structuredClone(db),set:async values=>Object.assign(db,structuredClone(values)),
    setAccessLevel:async v=>assert.equal(v.accessLevel,'TRUSTED_CONTEXTS')};
  let challenge;
  const identity={getRedirectURL:k=>k==='onedrive'?redirect:'',async launchWebAuthFlow({url,interactive}) {
    f.windows++;
    const q=new URL(url).searchParams;
    f.authorize={interactive,redirect:q.get('redirect_uri'),client:q.get('client_id'),scope:q.get('scope'),method:q.get('code_challenge_method')};
    challenge=q.get('code_challenge');
    await f.wait;
    return redirect+'?state='+q.get('state')+'&'+(f.callback??'code=fake');
  }};
  let parts=[],name,parent;
  const json=(v,s=200)=>Response.json(v,{status:s});
  const request=async(url,opts)=>{
    const check=(condition,label)=>{if(!condition) f.errors.push(label);};
    check(opts.credentials==='omit' && opts.referrerPolicy==='no-referrer' && opts.redirect==='error','privacy');
    if(url.endsWith('/token')){
      const b=opts.body;
      check(!b.has('client_secret') && b.get('client_id')===clientId,'public client');
      if(b.get('grant_type')==='refresh_token'){
        check(b.get('refresh_token')==='rotate'+f.renewals,'rotation');
        f.renewals++;
      }else check(createHash('sha256').update(b.get('code_verifier')).digest('base64url')===challenge,'S256');
      if(f.configError)return json({error:'invalid_grant',error_codes:[9002326]},400);
      return json({token_type:'Bearer',access_token:'fake'+f.renewals,expires_in:f.expiry??3600,refresh_token:'rotate'+f.renewals,
        scope:f.scope??'https://graph.microsoft.com/FILES.READWRITE user.read'});
    }
    const path=new URL(url).pathname;
    if(url.startsWith('https://graph.microsoft.com/')){
      check(opts.headers.Authorization==='Bearer fake'+f.renewals,'bearer');
      if(path.endsWith('/me')){
        if(f.expired && !f.renewals)return json({},401);
        return json({id:f.account});
      }
      if(path.endsWith('/me/drive'))return json({id:f.drive});
      if(path.endsWith('/root'))return json({id:f.root,folder:{}});
      if(path.endsWith(':/redown'))return f.folder ? json(f.folder):json({error:{code:f.missing??'itemNotFound'}},404);
      if(path.endsWith('/children')){
        f.creates++;
        f.folder={id:'drive!folder',name:'redown',folder:{},parentReference:{id:f.root,driveId:f.drive}};
        if(f.lostFolder)throw Error('lost');
        return json(f.folder,201);
      }
      if(path.endsWith('/createUploadSession')){
        if(f.sessionStatus)return json({},f.sessionStatus);
        name=JSON.parse(opts.body).item.name;
        parent=path.split('/').at(-3).slice(0,-1);
        return json({uploadUrl:f.endpoint??'https://test.up.1drv.com/opaque?secret=fixture'});
      }
      if(f.noProof)return json({},404);
      return json({...f.file,'@microsoft.graph.downloadUrl':f.download??'https://test.sharepoint.com/signed',
        ...f.mismatch,...(f.changed && f.reads ? {eTag:'changed'}:{})});
    }
    check(!opts.headers?.Authorization,'opaque authorization');
    if(opts.method==='GET'){
      if(++f.reads===1 && f.reacquire)return new Response(null,{status:403});
      return new Response(f.corrupt??f.bytes,{status:f.status??200});
    }
    f.ranges.push(opts.headers['Content-Range']);
    parts.push(opts.body);
    const bytes=Buffer.concat(parts);
    if(!f.ranges.at(-1).endsWith('/'+bytes.length))return json({nextExpectedRanges:[f.badRange??bytes.length+'-']},202);
    f.final++;
    check(db[journalKey].at(-1).outputs[0].providerStage==='submitted','checkpoint');
    f.bytes=bytes;
    f.file={id:'drive!item',name:f.rename?name.replace('.bin',' (1).bin'):name,size:bytes.length,eTag:'rev',
      parentReference:{id:parent,driveId:f.drive},file:{hashes:{quickXorHash:'different'}}};
    if(f.lost)throw Error('lost');
    return json(f.file,201);
  };
  f.provider=()=>createOneDrive({storage,identity,request,extensionId,emit:(...e)=>f.events.push(e)});
  f.od=f.provider();
  f.ops=createOperations(storage,{},{onedrive:f.od});
  f.save=async(id='onedrive-root',bytes=Buffer.from('bytes'))=>(await f.ops.run('native',1,async()=>({
    name:'_vti_example.bin',data:'data:application/octet-stream;base64,'+bytes.toString('base64'),
    targets:[{id,provider:'onedrive',authority:f.od.readiness()[id]}],claims:[[]]}),'onedrive')).outputs[0];
  return f;
}
test('S256, scope normalization, cold refresh, rotation, single interactive window and disconnect',async()=>{
  const f=fixture();f.expiry=1;
  await Promise.all([f.od.connect(),f.od.connect()]);
  assert.equal(f.windows,1);
  assert.deepEqual(f.authorize,{interactive:true,redirect,client:clientId,method:'S256',scope:scopes.join(' ')});
  const other=f.provider();
  await other.restore();await other.restore();
  assert.equal(f.renewals,2);
  assert.deepEqual(f.errors,[]);
  await other.disconnect();assert.deepEqual(await f.provider().restore(),{});
});
test('an in-flight callback cannot reverse logout',async()=>{
  const f=fixture();let resume;f.wait=new Promise(r=>resume=r);
  const login=f.od.connect();while(!f.windows)await new Promise(r=>setImmediate(r));
  await f.od.disconnect();resume();await assert.rejects(login,{code:'ONEDRIVE_AUTH_CHANGED'});
  assert.deepEqual(await f.provider().restore(),{});
});
for(const [options,code] of [[{scope:'Files.ReadWrite'},'ONEDRIVE_SCOPE_REQUIRED'],[{callback:'error=access_denied'},'ONEDRIVE_CANCELLED'],
  [{callback:'code=a&state=b'},'ONEDRIVE_CALLBACK_INVALID'],[{callback:'code=a&code=b'},'ONEDRIVE_CALLBACK_INVALID'],
  [{configError:true},'ONEDRIVE_CONFIG_REQUIRED']])test(JSON.stringify(options),async()=>{
  const f=Object.assign(fixture(),options);await assert.rejects(f.od.connect(),{code});assert.deepEqual(f.od.readiness(),{});
});
for(const key of ['account','drive','root'])test(key+' drift blocks silent and interactive replacement',async()=>{
  const f=fixture();await f.od.connect();f[key]='other';
  assert.equal((await f.save()).code,'ONEDRIVE_AUTH_CHANGED');assert.equal(f.final,0);
  await assert.rejects(f.od.connect(),{code:'ONEDRIVE_AUTH_CHANGED'});
});
test('401, ambiguous folder creation, sequential aligned ranges, rename, URL expiry, proof and privacy',async()=>{
  const f=fixture();await f.od.connect();Object.assign(f,{expired:true,lostFolder:true,rename:true,reacquire:true});
  await Promise.all([f.od.prepareFolder(),f.od.prepareFolder()]);
  const o=await f.save('onedrive-folder',Buffer.alloc(chunk*2+1,42));
  assert.equal(o.state,'complete');assert.equal(o.evidence,'provider-content-readback');
  assert.equal(f.creates,1);assert.equal(f.renewals,1);assert.equal(f.reads,2);
  assert.deepEqual(f.ranges,['bytes 0-5242879/10485761','bytes 5242880-10485759/10485761','bytes 10485760-10485760/10485761']);
  assert.deepEqual(f.errors,[]);assert.doesNotMatch(o.filename,/_vti_/i);
  assert.doesNotMatch(JSON.stringify([f.events,f.db[journalKey],f.od.status()]),/https|fake|rotate|secret/);
});
test('folder replacement refuses the old bound click',async()=>{
  const f=fixture();await f.od.connect();await f.od.prepareFolder();f.folder.id='other';
  assert.equal((await f.save('onedrive-folder')).code,'REDOWN_FOLDER_UNVERIFIED');assert.equal(f.final,0);
});
test('lost final reply reconciles by exact name after restart without a second write',async()=>{
  const f=fixture();await f.od.connect();f.lost=true;
  assert.equal((await f.save()).state,'uncertain');
  const ops=createOperations(f.storage,{},{onedrive:f.provider()});
  f.noProof=true;await ops.reconcile(true);assert.equal((await ops.list())[0].state,'pending');
  f.noProof=false;await ops.reconcile(true);assert.equal((await ops.list())[0].state,'complete');assert.equal(f.final,1);
});
for(const options of [{changed:true},{corrupt:'wrong'},{corrupt:'bigger'},{status:206},{download:'https://example.com'},
  {mismatch:{size:0}},{mismatch:{id:'other'}},{mismatch:{parentReference:{id:'drive!root',driveId:'other'}}}])
test('uncertain readback '+JSON.stringify(options),async()=>{
  const f=Object.assign(fixture(),options);await f.od.connect();
  assert.equal((await f.save()).state,'uncertain');await f.ops.reconcile(true);
  assert.equal((await f.ops.list())[0].state,'pending');assert.equal(f.final,1);
});
for(const options of [{sessionStatus:507},{sessionStatus:429},{sessionStatus:403},{endpoint:'http://1drv.com/'},{badRange:'5242880-x'}])
test('no final PUT '+JSON.stringify(options),async()=>{
  const f=Object.assign(fixture(),options);await f.od.connect();
  const o=await f.save('onedrive-root',options.badRange?Buffer.alloc(chunk+1):undefined);
  assert.equal(o.state,'failed');assert.equal(f.final,0);
});
test('endpoint validation',()=>{
  for(const host of ['1drv.com:8080','a@1drv.com','1drv.com.evil.invalid','evil1drv.com','graph.microsoft.com'])
    assert.throws(()=>microsoftUploadURL('https://'+host+'/'),{code:'ONEDRIVE_ENDPOINT_INVALID'});
});
test('old choices, mixed projection, v2 drive binding, conversion, legacy exclusion and Undo',async()=>{
  const f=fixture();await f.od.connect();
  const cfg=createConfig(f.storage,{version:'0.1.15'});
  const api=createApi({config:cfg,operations:f.ops,onedrive:f.od,menu:{project:async()=>{}},version:'0.1.15'});
  const call=(operation,params)=>api({version:1,operation,params},'shelf');
  const set=(kind,provider,id,revision)=>call('destinations.set',{kind,provider,id,revision,enabled:true,confirmed:true});
  await set('menu','dropbox','dropbox-root',0);
  const before=await cfg.read();
  assert.equal(before.menu.value.onedrive,undefined);
  await set('menu','onedrive','onedrive-folder',1);
  await set('screenshot','onedrive','onedrive-folder',0);
  const ready=f.od.readiness(),{menu}=await cfg.read();
  assert.deepEqual(menu.value.dropbox,before.menu.value.dropbox);
  assert.deepEqual(menuProjection(menu.value,ready)[0].children.map(t=>t.provider),['local','onedrive']);
  for(const kind of ['menu','screenshot']){
    const {text}=await call('manifest.export',{kind});
    const {projection,extraction}=await convertManifest(kind,text);
    const restored=await recombineManifest(kind,projection,extraction);
    assert.deepEqual(JSON.parse(restored.text),JSON.parse(text));
    if(kind==='screenshot'){
      assert.ok(inspectManifest(kind,projection).unavailable.length);
      const value=JSON.parse(text);
      const targets=()=>screenshotOutputs({revision:1,value},'https://example.org','screenshot.capture.alt-q',ready);
      assert.equal(targets()[1].authority.parentId,'drive!folder');
      value.rules[0].destinations[1].driveId='other';
      assert.equal(targets()[1].code,'ONEDRIVE_DESTINATION_UNAVAILABLE');
    }
  }
  await cfg.applyAction({action:'undo',kind:'menu',target:menu.undo.id,revision:2});
  assert.deepEqual((await cfg.read()).menu.value,before.menu.value);
});
test('only a confirmed missing folder permits creation',async()=>{
  const f=fixture();await f.od.connect();f.missing='other';
  await assert.rejects(f.od.prepareFolder(),{code:'REDOWN_FOLDER_UNVERIFIED'});
  assert.equal(f.creates,0);
});
test('OneDrive and other providers keep all eight menu leaves distinct',async()=>{
  const {providerPositions,defaultOneDrive,defaultDropbox,defaultGoogleDrive,defaultLocalDownloads}=await import('../../../redown-mini/src/destinations.mjs');
  const value={localDownloads:defaultLocalDownloads(),googleDrive:defaultGoogleDrive(),dropbox:defaultDropbox(),onedrive:defaultOneDrive()};
  for(const block of Object.values(value))for(const p of block.positions)p.enabled=true;
  const ready=Object.fromEntries(providerPositions(value).map(({id})=>[id,{epoch:id}]));
  const groups=menuProjection(value,ready)[0].children;
  assert.deepEqual(groups.map(g=>g.title),['Local','Google Drive','Dropbox','OneDrive']);
  assert.equal(new Set(groups.flatMap(g=>g.children.map(c=>c.id))).size,8);
});
