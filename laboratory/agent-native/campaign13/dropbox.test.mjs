import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createDropbox,scopes,clientId} from '../../../redown-mini/src/dropbox.mjs';
import {dropboxHash} from '../../../redown-mini/src/dropbox-upload.mjs';
import {createOperations} from '../../../redown-mini/src/operations.mjs';
import {createConfig} from '../../../redown-mini/src/config.mjs';
import {createApi} from '../../../redown-mini/src/api.mjs';
import {menuProjection,screenshotOutputs} from '../../../redown-mini/src/destinations.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest();
const home = 'https://test.chromiumapp.org/dropbox';
function fixture() {
  const db = {}, f = {account:'dbid:fixture',root:'12',windows:0,renewals:0,finish:0,created:0,offsets:[]};
  const storage = {get:async()=>structuredClone(db),set:async value=>Object.assign(db,structuredClone(value)),
    setAccessLevel:async level=>assert.equal(level.accessLevel,'TRUSTED_CONTEXTS')};
  let challenge;
  const identity = {getRedirectURL:()=>home,async launchWebAuthFlow({url,interactive}) {
    f.windows++;
    const q = new URL(url).searchParams;
    assert.ok(interactive);
    assert.equal(q.get('redirect_uri'),home);
    assert.equal(q.get('client_id'),clientId);
    assert.equal(q.get('scope'),scopes.join(' '));
    assert.equal(q.get('token_access_type'),'offline');
    assert.equal(q.get('code_challenge_method'),'S256');
    challenge=q.get('code_challenge');
    await f.wait;
    return home+'?state='+q.get('state')+'&'+(f.callback??'code=fixture');
  }};
  const folder = {'.tag':'folder',id:'id:Folder',path_lower:'/redown'};
  const json=(data,status=200)=>Response.json(data,{status});
  const missing=()=>json({error:{'.tag':'path',path:{'.tag':'not_found'}}},409);
  let chunks;
  async function request(url,opts) {
    if(url.endsWith('/token')) {
      assert.equal(opts.body.get('client_id'),clientId);
      if(opts.body.get('grant_type')==='refresh_token'){
        f.renewals++;
        assert.equal(opts.body.get('refresh_token'),'offline-test');
        return json({access_token:'renewed',expires_in:3600});
      }
      assert.equal(challenge,digest(opts.body.get('code_verifier')).toString('base64url'));
      return json({access_token:'fixture',refresh_token:'offline-test',scope:f.scope??scopes.join(' '),expires_in:f.expiry??3600});
    }
    if(url.endsWith('/get_current_account')) {
      if(f.expired && opts.headers.Authorization==='Bearer fixture')return json({},401);
      return json({account_id:f.account,root_info:{home_namespace_id:f.root}});
    }
    if(url.endsWith('/list_folder'))return json({entries:[]},f.rootStatus??200);
    if(url.endsWith('/get_metadata')){
      const path=JSON.parse(opts.body).path;
      if(path==='/redown')return f.folder ? json(f.folder) : missing();
      if(!f.file||f.noProof)return missing();
      return json({...f.file,...f.mismatch});
    }
    if(url.endsWith('/create_folder_v2')) {
      f.created++;f.folder=folder;
      return json({metadata:folder});
    }
    const arg=JSON.parse(opts.headers['Dropbox-API-Arg']);
    if(url.endsWith('/start')){chunks=[];return json({session_id:'test'});}
    f.offsets.push(arg.cursor.offset);
    chunks.push(opts.body);
    if(url.endsWith('/append_v2'))return json(null);
    assert.ok(url.endsWith('/finish'));f.finish++;
    assert.equal(arg.commit.mode,'add');
    f.path=arg.commit.path;
    if(f.status)return json({error:{'.tag':'path',path:{'.tag':'insufficient_space'}}},f.status);
    const bytes = Buffer.concat(chunks);
    f.file={'.tag':'file',id:'id:One',rev:'a',name:f.path.split('/').pop(),size:bytes.length,
      path_lower:f.path.replace('id:Folder','/redown').toLowerCase(),content_hash:await dropboxHash(bytes)};
    if(f.lost)throw Error('reply lost');
    return json(f.file);
  }
  f.provider=()=>createDropbox({storage,identity,extensionId:'test',request});
  f.dropbox=f.provider();f.storage=storage;
  f.ops=createOperations(storage,{},{extensionId:'test',dropbox:f.dropbox});
  f.save=async (id='dropbox-root',bytes=Buffer.from('bytes'))=>{
    const authority=f.dropbox.readiness()[id];
    return (await f.ops.run('native',1,async()=>({data:'data:application/octet-stream;base64,'+bytes.toString('base64'),
      name:'fixture.bin',targets:[{id,provider:'dropbox',authority}],claims:[[]]}),'dropbox')).outputs[0];
  };
  return f;
}

test('PKCE coalesces, persists, rotates on cold start and fences logout',async()=>{
  const f=fixture();f.expiry=5;
  const states=await Promise.all([f.dropbox.connect(),f.dropbox.connect()]);
  assert.equal(f.windows,1);assert.ok(states.every(s=>s.state==='connected'&&!s.accessToken));
  const restored=f.provider();
  assert.deepEqual(await restored.restore(),f.dropbox.readiness());assert.equal(f.renewals,1);
  await restored.disconnect();assert.deepEqual(await f.provider().restore(),{});
  await restored.connect();assert.equal(f.windows,2);
});
test('late login cannot undo disconnect',async()=>{
  const f=fixture();let resume;f.wait=new Promise(r=>resume=r);
  const login=f.dropbox.connect();while(!f.windows)await new Promise(r=>setImmediate(r));
  await f.dropbox.disconnect();resume();await assert.rejects(login,{code:'DROPBOX_AUTH_CHANGED'});
  assert.deepEqual(await f.provider().restore(),{});
});
for(const [overrides,code] of [
  [{callback:'code=x&state=bad'},'DROPBOX_CALLBACK_INVALID'],[{callback:'error=access_denied'},'DROPBOX_CANCELLED'],
  [{scope:'account_info.read'},'DROPBOX_SCOPE_REQUIRED'],[{rootStatus:403},'DROPBOX_ROOT_UNAVAILABLE']
])test(code,async()=>{
  const f=Object.assign(fixture(),overrides);
  await assert.rejects(f.dropbox.connect(),{code});assert.deepEqual(f.dropbox.readiness(),{});
});
for(const key of ['account','root'])test(key+' drift blocks dispatch',async()=>{
  const f=fixture();await f.dropbox.connect();f[key]='42';
  assert.equal((await f.save()).code,'DROPBOX_AUTH_CHANGED');assert.equal(f.finish,0);
});
test('401 renewal, missing folder repair, 4 MiB append cursors and independent checksum',async()=>{
  const f=fixture();await f.dropbox.connect();f.expired=true;
  await Promise.all([f.dropbox.prepareFolder(),f.dropbox.prepareFolder()]);
  assert.equal(f.created,1);assert.equal(f.renewals,1);f.folder=null;
  const size=4*1024*1024,bytes=Buffer.alloc(2*size+1,81);
  const o=await f.save('dropbox-folder',bytes);
  assert.equal(o.state,'complete');assert.equal(f.created,2);
  assert.deepEqual(f.offsets,[0,size,2*size]);assert.equal(f.path,'id:Folder/'+o.filename);
  const blocks=[bytes.subarray(0,size),bytes.subarray(size,2*size),bytes.subarray(2*size)];
  assert.equal(o.dropboxContentHash,digest(Buffer.concat(blocks.map(digest))).toString('hex'));
});
test('lost finish reply survives restart and is reconciled without replay',async()=>{
  const f=fixture();await f.dropbox.connect();f.lost=true;
  assert.equal((await f.save()).state,'uncertain');
  const ops=createOperations(f.storage,{},{dropbox:f.provider()});
  f.noProof=true;await ops.reconcile(true);assert.equal((await ops.list())[0].state,'pending');
  f.noProof=false;await ops.reconcile(true);assert.equal((await ops.list())[0].state,'complete');
  assert.equal(f.finish,1);
});
for(const mismatch of [{rev:'wrong'},{content_hash:'wrong'},{size:0},{path_lower:'/wrong'},{id:'id:Other'}])
test('proof mismatch '+Object.keys(mismatch)[0],async()=>{
  const f=fixture();await f.dropbox.connect();f.mismatch=mismatch;
  const o=await f.save();assert.equal(o.state,'uncertain');
  await f.ops.reconcile(true);assert.equal((await f.ops.list())[0].state,'pending');assert.equal(f.finish,1);
});
for(const [status,code] of [[409,'DROPBOX_STORAGE_FULL'],[429,'PROVIDER_RATE_LIMIT']])
test('definitive refusal '+status,async()=>{
  const f=fixture();await f.dropbox.connect();f.status=status;
  const o=await f.save();assert.equal(o.code,code);assert.equal(o.state,'failed');assert.equal(f.finish,1);
});
test('native and screenshot ownership, v2 export and home fence',async()=>{
  const f=fixture();await f.dropbox.connect();
  const config=createConfig(f.storage,{version:'0.1.14'});
  const api=createApi({config,operations:f.ops,dropbox:f.dropbox,menu:{project:async()=>{}},version:'0.1.14'});
  const call=(operation,params)=>api({version:1,operation,params},'shelf');
  for(const kind of ['menu','screenshot'])await call('destinations.set',{kind,revision:0,provider:'dropbox',id:'dropbox-folder',enabled:true,confirmed:true});
  const ready=f.dropbox.readiness(),{menu}=await config.read();
  const tree=menuProjection(menu.value,ready)[0].children;
  assert.deepEqual(tree.map(t=>t.provider),['local','dropbox']);
  const {text}=await call('manifest.export',{kind:'screenshot'});
  const value=JSON.parse(text);
  const rule=value.rules[0];assert.equal(rule.destinations[1].rootId,'12');
  const targets=()=>screenshotOutputs({revision:1,value},'https://example.org','screenshot.capture.alt-q',ready);
  assert.equal(targets()[1].authority.parentId,'id:Folder');
  rule.destinations[1].rootId='99';assert.equal(targets()[1].code,'DROPBOX_DESTINATION_UNAVAILABLE');
});
