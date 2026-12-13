import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navigation } from '../../../redown-mini/src/navigation.mjs';
test('J28 window-scoped consumption, repeat, rejection and expiry', async () => {
  let now = 0;
  const events = [];
  const nav = navigation(
    {
      sidePanel: {
        open: async ({ windowId }) => {
          if (windowId === 8) throw Error();
        },
      },
      runtime: { sendMessage: async () => {} },
    },
    (...args) => events.push(args),
    () => now,
  );
  nav.open(1);
  nav.open(1);
  nav.open(2);
  nav.open(8);
  await Promise.resolve();
  assert.ok(nav.take(1));
  assert.ok(!nav.take(1) && !nav.take(3) && !nav.take(8));
  now += 6000;
  assert.ok(!nav.take(2));
  assert.ok(events.some((e) => e[2].code === 'SETTINGS_OPEN_FAILED'));
});
test('Chrome lifecycle, cold worker, rapid commands and two independent windows', async () => {
  const calls=[], stored={}, events={};
  const panel = {open:async ({windowId})=>calls.push(windowId), close:async ({windowId})=>calls.push(-windowId)};
  for (const name of ['onOpened','onClosed']) panel[name]={addListener:f=>events[name]=f};
  const api={sidePanel:panel,storage:{session:{get:async()=>stored,set:async o=>Object.assign(stored,o)}},runtime:{sendMessage:async()=>{}}};
  let nav=navigation(api,()=>{});
  await nav.open(1);
  events.onOpened({windowId:1});
  events.onOpened({windowId:2});
  nav=navigation(api,()=>{});
  await nav.open(2);
  events.onClosed({windowId:2});
  events.onClosed({windowId:1});
  await nav.open(1);
  nav.open(1);
  events.onOpened({windowId:1});
  events.onClosed({windowId:1});
  await Promise.resolve();
  assert.equal(nav.take(1),false);
  assert.deepEqual(calls,[1,-2,1,-1]);
});
