import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { capturePlan, createScreenshotRules, parseScreenshotManifest, screenshotCommands } from '../../../src/screenshot/rules.mjs';
import { initialScreenshot, screenshotManifest, screenshotPlan } from '../../../redown-mini/src/contract.mjs';

const vectors = JSON.parse(await readFile(new URL('../campaign8/scenarios.json', import.meta.url)));
const collisions = new Set((await readFile(new URL('v0.1/priority-collisions.jsonl', import.meta.url), 'utf8')).trim()
  .split('\n').map(value => JSON.parse(value)['Priority ID']));
const local = { provider: 'local' };
const [first, second] = screenshotCommands;
const rule = { name: 'Local fixture', active: true, websites: [], destinations: [local] };
const manifest = (rules, extra = {}) => JSON.stringify({ schemaVersion: 1, rules, ...extra });
const regular = (config, commandId = first, context = { url: vectors.page }, oneOff) => capturePlan({
  ids: { captureId: '00000000-0000-4000-8000-000000000001', commandId }, config, context, oneOff, startedAt: 0
});
const sources = (plan, config) => (plan?.outputs ?? []).map(output =>
  output.ruleIds.map(id => config.rules.findIndex(card => card.ruleId === id)));
function mini(config, commandId = first, revision = 1, url = vectors.page) {
  try { return screenshotPlan(config, revision, url, commandId); }
  catch (error) {
    if (error.code !== 'SCREENSHOT_NO_MATCHING_RULES') throw error;
    return [];
  }
}

test('PR-002/003: existing VIII fixed partitions agree on both bindings, activity, shortcut and website', () => {
  assert.ok(collisions.has('PR-002') && collisions.has('PR-003'));
  let cases = 0;
  for (const site of vectors.websitePartitions) {
    for (const [command, other] of [[first, second], [second, first]]) {
      for (const [active, shortcut, participates] of [
        [false, undefined, false], [false, command, false], [false, other, false],
        [true, undefined, true], [true, command, true], [true, other, false]
      ]) {
        const input = manifest([{ ...rule, active, shortcut, websites: site.conditions }]);
        const original = parseScreenshotManifest(input);
        const localOnly = screenshotManifest(input);
        const expected = participates && site.matches ? [[0]] : [];
        assert.deepEqual(sources(regular(original, command), original), expected, 'Regular ' + site.id);
        assert.deepEqual(mini(localOnly, command), expected, 'Mini ' + site.id);
        cases++;
      }
    }
  }
  assert.equal(cases, 108);
});

test('PR-001/002/005: dedup and ordering are comparable; one-off and retired Automatic have their own disposition', () => {
  assert.ok(['PR-001', 'PR-002', 'PR-005'].every(id => collisions.has(id)));
  for (const [dedup, expected] of [[true, [[0, 2]]], [false, [[0], [2]]]]) {
    const input = manifest([rule, { ...rule, name: 'retired' }, { ...rule, name: 'peer' }], { dedup, automaticRule: 1 });
    const original = parseScreenshotManifest(input);
    assert.deepEqual(sources(regular(original), original), expected);
    assert.deepEqual(mini(screenshotManifest(input)), expected);
    const oneOff = regular({ ...original, onboardingVirgin: true }, first, undefined, local);
    assert.deepEqual(sources(oneOff, original), [[]]);
    assert.equal(oneOff.configurationVersion, null);
  }
  assert.deepEqual(mini(initialScreenshot(), first, 0), [[]]);
  const empty = parseScreenshotManifest(manifest([]));
  assert.deepEqual(sources(regular({ ...empty, onboardingVirgin: true }), empty), [[]]);
  assert.deepEqual(mini(initialScreenshot()), []);
  assert.equal(regular({ ...empty, configured: true }), null);
});

test('PR-004: page admission is a hard gate even when Regular has an admitted one-off or Mini is virgin', () => {
  assert.ok(collisions.has('PR-004'));
  for (const url of ['chrome://extensions/', 'https://user:password@example.test/', 'not a URL']) {
    const input = parseScreenshotManifest(manifest([rule]));
    assert.throws(() => regular(input, first, { url }, local), { code: 'SCREENSHOT_PAGE_UNSUPPORTED' });
    assert.throws(() => mini(initialScreenshot(), first, 0, url), { code: 'SCREENSHOT_PAGE_UNSUPPORTED' });
  }
});

test('Regular Local restore retains unrestricted configuration and aborts before a queued write', async () => {
  const state = {};
  let writes = 0;
  const owner = createScreenshotRules({
    storage: { get: async key => ({ [key]: structuredClone(state[key]) }),
      set: async update => { writes++; Object.assign(state, structuredClone(update)); } }
  });
  const fixture = manifest([rule], { defaultRule: 0 });
  const initial = await owner.restoreLocalManifest(fixture, new AbortController().signal);
  const second = await owner.restoreLocalManifest(fixture, new AbortController().signal);
  assert.equal(initial.rules.length, 1);
  assert.equal(second.revision, initial.revision);
  assert.equal(writes, 1);
  await assert.rejects(owner.restoreLocalManifest(fixture, AbortSignal.abort()), { name: 'AbortError' });
  assert.equal(writes, 1);
});
