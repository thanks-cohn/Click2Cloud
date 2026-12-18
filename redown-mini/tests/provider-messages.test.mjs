import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { providerCondition, providerMessage, loadProviderMessages } from '../src/provider-messages.mjs';

const messages = JSON.parse(await readFile(new URL('../src/provider-messages.json', import.meta.url)));
const providers = ['google', 'dropbox', 'onedrive'];
for (const provider of providers) {
  test(provider + ': all actual shelf conditions and precedence', () => {
    const connected = { state: 'connected' };
    const expired = provider.toUpperCase() + '_TOKEN_EXPIRED';
    const cases = [
      [{state:'disconnected'}, false, 'disconnected'],
      [{state:'unregistered'}, false, 'disconnected'],
      [{state:'connecting'}, false, 'connecting'],
      [connected, false, 'connected'],
      [{...connected, folderPending:true, folderReady:true}, true, 'folderPending'],
      [{...connected, folderReady:true}, true, 'folderReady'],
      [{...connected, folderReady:true}, false, provider === 'google' ? 'connected' : 'folderReady'],
      [{...connected, folderError:'FOLDER_ERROR'}, false, 'connected'],
      [{...connected, folderError:'FOLDER_ERROR'}, true, 'error'],
      [{...connected, folderPending:true, connectionError:'UNKNOWN'}, true, 'error'],
      [{state:'disconnected', connectionError:expired}, false, 'expired']
    ];
    for (const [state,selected,condition] of cases) {
      assert.equal(providerCondition(provider,state,selected),condition);
      assert.equal(providerMessage(messages,provider,condition),messages[provider][condition]);
      assert.ok(messages[provider][condition].trim());
    }
  });
}
test('local is always ready; no invented save states', () => {
  assert.equal(providerCondition('local', {}, false), 'ready');
  assert.equal(providerMessage(messages, 'local', 'ready'), messages.local.ready);
});
test('editing only copy changes output, not the selected condition', () => {
  const changed = structuredClone(messages);
  changed.google.connected = '<b>My custom message</b>';
  assert.equal(providerCondition('google', {state:'connected'},false),'connected');
  assert.equal(providerMessage(changed,'google','connected'),'<b>My custom message</b>');
  assert.equal(providerMessage(changed,'dropbox','connected'),messages.dropbox.connected);
  for (const invalid of [null, {}, 42, {google:{connected:''}}, {google:{connected:42}}]) {
    assert.equal(providerMessage(invalid,'google','connected'),'Ready when you are!');
  }
});
test('packaged config loads, malformed or missing config does not block startup', async () => {
  assert.deepEqual(await loadProviderMessages(async url => {
    assert.ok(url.pathname.endsWith('/provider-messages.json'));
    return {ok:true,json:async()=>messages};
  }),messages);
  assert.deepEqual(await loadProviderMessages(async()=>({ok:false})),{});
  assert.deepEqual(await loadProviderMessages(async()=>{throw Error('missing');}),{});
  assert.deepEqual(await loadProviderMessages(async()=>({ok:true,json:async()=>{throw Error('invalid JSON');}})),{});
});
