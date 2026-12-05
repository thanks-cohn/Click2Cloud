import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(process.argv[3]??'.');
assert(process.argv[2], 'Pass the pinned baseline checkout as the first argument.');
const candidates=[['baseline',pathToFileURL(resolve(process.argv[2],'src/basic/lib/auth.js')).href],['candidate',pathToFileURL(resolve(root,'src/basic/lib/auth.js')).href]];
for (const [tree,path] of candidates) {
 const {AUTH_SCOPES,basicAuthKey,createAuth}=await import(path);
 const key=basicAuthKey('google');
 const initial={connected:true,scopes:AUTH_SCOPES.google,identity:['exact-account'],screenshotConnectedAt:1};
 for (const mode of ['failure','success']) {
  const captured=Promise.withResolvers(), old=Promise.withResolvers();
  let record=structuredClone(initial), passive=0, interactive=0;
  const chrome={runtime:{getManifest:()=>({oauth2:{client_id:'fixture.apps.googleusercontent.com'}})},
   storage:{local:{get:async()=>({[key]:structuredClone(record)}),set:async data=>{record=structuredClone(data[key])}}},
   identity:{getAuthToken:async ({interactive: open})=>{
    if(open){interactive++;return {token:'fixture-new',grantedScopes:AUTH_SCOPES.google};}
    passive++;captured.resolve();return old.promise;
   }}};
  const auth=createAuth({chrome,trustedStorage:async()=>{},fetch:async()=>Response.json({user:{permissionId:'exact-account'}})});
  const screenshot=auth.screenshotAuthorization('google').then(()=> 'ready',error=>error.code);
  await captured.promise;
  const status=auth.status('google');
  await auth.logout('google');
  const reconnect=await auth.connect('google');
  old.resolve(mode==='success'?{token:'fixture-old',grantedScopes:AUTH_SCOPES.google}:undefined);
  const [result, oldStatus]=await Promise.all([screenshot,status]);
  const {connected}=auth.screenshotConnection('google',record);
  assert.equal(connected,tree==='candidate'||mode==='success');
  assert.equal(result,mode==='failure'?'AUTH_REQUIRED':'AUTH_CHANGED');
  assert.equal(oldStatus.reason,'READY');
  assert.equal(reconnect.reason,'READY');
  assert.equal(passive,1);
  assert.equal(interactive,1);
  console.log(JSON.stringify({tree,mode,result,oldStatus:oldStatus.reason,reconnect:reconnect.reason,connected,passive,interactive}));
 }
}
