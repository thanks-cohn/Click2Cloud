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
