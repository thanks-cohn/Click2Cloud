import test from 'node:test';
import assert from 'node:assert/strict';
import { disclosures } from '../../../redown-mini/src/disclosures.mjs';

function page(store) {
  const on = {};
  const button = {addEventListener: (name, fn) => { on.press = fn; }};
  const details = [false, false, true].map(hidden => ({
    open: false, hidden, closest() { return this.hidden; }
  }));
  const refresh = disclosures({
    getElementById: () => button,
    addEventListener: (name, fn) => { on[name] = fn; },
    querySelectorAll: () => details
  }, {
    local: { get: async () => ({ ...store }), set: async row => Object.assign(store, row) },
    onChanged: { addListener: fn => { on.change = fn; } }
  });
  return { on, details, button, refresh };
}

test('persistent expansion covers rerenders and new History rows, respects visibility and collapse', async () => {
  const store = {};
  const first = page(store);
  await first.on.press();
  assert.equal(first.button.textContent, 'Collapse All (Development)');
  assert.deepEqual(first.details.map(item => item.open), [true, true, false]);
  const shelf = page(store);
  await Promise.resolve();
  assert.equal(shelf.details[0].open, true);
  shelf.details[2].hidden = false;
  shelf.details.push({ open: false, closest: () => false });
  shelf.refresh();
  assert.ok(shelf.details.every(item => item.open));
  let prevented = false;
  const event = { target: { closest: () => true }, preventDefault() { prevented = true; } };
  shelf.on.click(event);
  assert.equal(prevented, true);
  await shelf.on.press();
  assert.equal(shelf.button.textContent, 'Expand All (Development)');
  assert.ok(shelf.details.every(item => !item.open));
  prevented = false;
  shelf.on.click(event);
  assert.equal(prevented, false);
  shelf.details[0].open = true;
  shelf.refresh();
  assert.equal(shelf.details[0].open, true);
});
