import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=process.argv[2]??'.';
const expected=process.argv[3]==='old';
const load=relative=>import(pathToFileURL(resolve(root,relative)));
const [{createCloudflareOAuth,cloudflareOAuthKey},{createScreenshotConnections},{createScreenshotBackground},{screenshotDefaultCard}]=await Promise.all([
 load('src/auth/cloudflare-oauth.mjs'),load('src/screenshot/connections.mjs'),load('extension/screenshot-background.mjs'),load('src/screenshot/rules.mjs'),
]);
const copy=x=>structuredClone(x);
const storage=new Map(), session=new Map();
const lookup=(map,keys)=>Object.fromEntries([keys].flat().filter(k=>map.has(k)).map(k=>[k,copy(map.get(k))]));
const record={sessionId:'fixture-session',accessToken:'fixture-only',expiresAt:Date.now()+1e6,accounts:[{id:'fixture-account'}],screenshotConnections:[{id:'fixture-account',at:1}]};
storage.set(cloudflareOAuthKey,record);
const sent=Promise.withResolvers(), response=Promise.withResolvers(), removing=Promise.withResolvers(), unblocked=Promise.withResolvers();
const chrome={
 storage:{
  local:{
   get:async keys=>lookup(storage,keys),
   set:async patch=>{for(const [key,value] of Object.entries(patch))storage.set(key,copy(value));},
   remove:async key=>storage.delete(key),
  },
  session:{
   get:async keys=>lookup(session,keys),
   set:async patch=>{removing.resolve();await unblocked.promise;for(const [key,value] of Object.entries(patch))session.set(key,copy(value));}
  }
 },
 runtime:{sendMessage:async()=>{}}
};
const oauth=createCloudflareOAuth({chrome,fetch:async()=>{sent.resolve();return response.promise;}});
const screenshotConnections=createScreenshotConnections({chrome,trustedStorage:async()=>{}});
const host=createScreenshotBackground({chrome,oauth,screenshotConnections});
await host.settings.initializeVirgin();
const proving=host.completeDefault();
await sent.promise;
const disconnecting=oauth.disconnect();
await removing.promise;
response.resolve(Response.json({success:true,result:{name:'redown'}}));
await proving;
const before=Boolean(screenshotDefaultCard(await host.settings.read()));
unblocked.resolve();
await disconnecting;
const after=Boolean(screenshotDefaultCard(await host.settings.read()));
const remainingAuth=storage.has(cloudflareOAuthKey);
assert.equal(before,expected);
assert.equal(after,expected);
assert.equal(remainingAuth,false);
console.log(JSON.stringify({installedWhileDisconnecting:before,installedAfterDisconnect:after,remainingAuth}));
