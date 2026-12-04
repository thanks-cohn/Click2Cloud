import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const base = resolve(process.argv[2] ?? '.');
const { createScreenshotRules, capturePlan, screenshotManifestJson, screenshotPreference } =
  await import(pathToFileURL(resolve(base, 'src/screenshot/rules.mjs')));
const { bindBasicScreenshotPlan } =
  await import(pathToFileURL(resolve(base, 'src/screenshot/connections.mjs')));

const primary = 'screenshot.capture.alt-q';
const secondary = 'screenshot.capture.ctrl-shift-y';
const local = { provider: 'local' };
const folder = { provider: 'google', accountId: 'qa-drive', location: 'redown-folder' };
const general = { ...folder, location: 'general-cloud' };
const root = { provider: 'google', accountId: 'qa-drive' };
const configJson = (rules, extra = {}) => JSON.stringify({ schemaVersion: 1, rules, ...extra });
const card = (destinations, extra = {}) => ({ name: 'QA', active: true, websites: [], destinations, ...extra });
const results = [];
async function check(id, run) {
  try {
    results.push({ id, status: 'PASS', observation: await run() });
  } catch (error) {
    results.push({ id, status: 'FAIL', message: error.message, stack: error.stack });
  }
}
function setup() {
  let payload;
  let fault = null;
  const store = {
    async get(key) {
      if (fault === 'get') throw Error('fixture read unavailable');
      return { [key]: structuredClone(payload) };
    },
    async set(change) {
      if (fault === 'set') throw Error('fixture write unavailable');
      payload = structuredClone(change[screenshotPreference]);
    },
  };
  const settings = createScreenshotRules({ storage: store, authorizeTarget: target => target });
  const change = settings.change;
  const read = settings.read;
  const apply = async json => change('replace-manifest', {
    json, expectedRevision: (await read()).revision, approve: async () => {},
  });
  const prove = () => change('prove-default', { target: folder, current: async () => true });
  return { change, read, apply, prove, corrupt: value => { payload = value; }, fault: value => { fault = value; } };
}
function deferred() {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  return { release, wait };
}
function plan(config, commandId = primary, url = 'https://example.test/a', oneOff = null) {
  return capturePlan({ ids: { captureId: 'fixture', commandId }, config, context: { url }, oneOff });
}
const semantic = snapshot => snapshot.rules.map(({ ruleId, ...rule }) => rule);

await check('E-PROVENANCE', async () => {
  const virgin = setup(), pending = setup(), empty = setup();
  await pending.change('reserve-default', { target: folder });
  await empty.apply(configJson([]));
  const snapshots = await Promise.all([virgin.read(), pending.read(), empty.read()]);
  assert.equal(new Set(snapshots.map(value => screenshotManifestJson(value))).size, 1);
  await virgin.change('reserve-default', { target: folder });
  const finalists = await Promise.all([virgin.prove(), pending.prove(), empty.prove()]);
  assert.deepEqual(finalists.map(value => !!value.defaultRuleId), [true, true, false]);
  return { byteEqual: true, firstProofEstablishes: [true, true, false], order: ['virgin', 'pending', 'confirmed-empty'] };
});

await check('E-LEGACY-LIMIT', async () => {
  const rows = [];
  for (const limit of [undefined, 1, 2, 3, 4]) {
    const state = setup();
    if (limit !== undefined) await state.change('set-card-limit', { limit });
    const json = configJson([card([local])]);
    const first = await state.apply(json);
    const second = await state.apply(json);
    assert.deepEqual(semantic(first), semantic(second));
    const churn = first.revision !== second.revision;
    assert.equal(churn, limit !== undefined);
    assert.equal(first.rules[0].ruleId !== second.rules[0].ruleId, churn);
    const canonical = await state.apply(screenshotManifestJson(second));
    assert.equal(canonical.revision, second.revision);
    rows.push({ limit: limit ?? 'implicit-3', churn });
  }
  return rows;
});

await check('E-EQUIVALENT-ORDER', async () => {
  const state = setup();
  const host = { kind: 'host', value: 'example.test' };
  const all = { kind: 'all' };
  const first = await state.apply(configJson([card([local], { websites: [host, all] })]));
  const second = await state.apply(configJson([card([local], { websites: [all, host] })]));
  assert.ok(second.revision > first.revision);
  assert.notEqual(first.rules[0].ruleId, second.rules[0].ruleId);
  for (const url of ['https://example.test/a', 'https://elsewhere.test/']) {
    assert.deepEqual(plan(first, primary, url).outputs.map(item => item.target),
      plan(second, primary, url).outputs.map(item => item.target));
  }
  return { sameBooleanScope: true, sameRouteInTestedContexts: true, churn: true,
    ownerDecision: 'Whether authored website order is part of effective Manifest equality' };
});

await check('E-STALE-WRITE', async () => {
  const state = setup();
  const before = await state.change('select-default', { target: local });
  const representative = before.rules[0];
  const first = state.change('save', {
    ...representative, expectedRevision: representative.revision,
    websites: [{ kind: 'host', value: 'new.test' }],
  });
  const oldSelector = state.change('select-default', { target: general });
  const [advanced, actual] = await Promise.all([first, oldSelector]);
  assert.equal(actual.rules[0].destinations[0].provider, 'google');
  assert.deepEqual(actual.rules[0].websites, advanced.rules[0].websites);
  await assert.rejects(state.change('save', {
    ...representative, expectedRevision: representative.revision,
  }), { code: 'SCREENSHOT_RULE_CHANGED' });
  return { advancedScopeRetained: true, olderSelectorChangedDestination: true, staleCardRejected: true };
});

await check('E-IMPORT-PROOF', async () => {
  const state = setup();
  await state.change('reserve-default', { target: folder });
  const approveStarted = deferred(), approve = deferred();
  const revision = (await state.read()).revision;
  const replacement = state.change('replace-manifest', {
    json: configJson([]), expectedRevision: revision,
    async approve() { approveStarted.release(); await approve.wait; },
  });
  await approveStarted.wait;
  const late = state.prove();
  assert.equal((await state.read()).revision, revision);
  approve.release();
  const [imported, proof] = await Promise.all([replacement, late]);
  assert.equal(proof.revision, imported.revision);
  assert.equal(proof.defaultRuleId, undefined);
  return { oldSnapshotVisibleBeforeCommit: true, confirmedEmptyWins: true };
});

await check('E-PREFERENCE-LOSS', async () => {
  const state = setup();
  const before = await state.change('select-default', { target: local });
  const separateCurrentFixture = { generation: 19, marker: 'established' };
  state.corrupt(undefined);
  assert.equal((await state.read()).revision, 0);
  await state.change('reserve-default', { target: folder });
  const after = await state.prove();
  assert.equal(after.rules[0].destinations[0].provider, 'google');
  assert.equal(before.rules[0].destinations[0].provider, 'local');
  assert.equal(separateCurrentFixture.generation, 19);
  state.corrupt({ schemaVersion: 1, rules: 'damaged' });
  await assert.rejects(state.read(), { code: 'SCREENSHOT_RULES_UNAVAILABLE' });
  return { independentPreferenceMissingLooksVirgin: true, laterProofCanElect: true,
    corruptFailsClosed: true, scope: 'settings owner with synthetic in-memory store; no actual recovery or eviction' };
});

await check('E-WRITER-RECOVERY', async () => {
  const state = setup();
  await state.change('reserve-default', { target: folder });
  const before = await state.read();
  state.fault('set');
  await assert.rejects(state.change('select-default', { target: local }), /fixture write unavailable/);
  assert.deepEqual(await state.read(), before);
  state.fault(null);
  const after = await state.change('select-default', { target: local });
  assert.equal(after.pendingDefault, undefined);
  assert.equal((await state.prove()).revision, after.revision);
  return { rejectedWriteRetainedPending: true, laterWriteSucceeded: true, staleProofRefused: true };
});

await check('E-ORACLE-FINITE', async () => {
  const websites = [
    { spec: [], expected: [true, true, true] },
    { spec: [{ kind: 'host', value: 'example.test' }], expected: [true, false, false] },
    { spec: [{ kind: 'domain', value: 'example.test' }], expected: [true, true, false] },
    { spec: [{ kind: 'url', value: 'https://example.test/a' }], expected: [true, false, false] },
    { spec: [{ kind: 'all' }, { kind: 'host', value: 'example.test' }], expected: [true, true, true] },
  ];
  const urls = ['https://example.test/a', 'https://child.example.test/a', 'https://elsewhere.test/'];
  const variants = [null, primary, secondary].flatMap(shortcut =>
    [true, false].flatMap(active => websites.map(web => ({ shortcut, active, web }))));
  let count = 0;
  for (const left of variants) for (const right of variants) {
    for (const retired of [false, true]) for (const dedup of [false, true]) {
      const id1 = 'left', id2 = 'right';
      const config = { revision: 9, dedup, defaultRuleId: id1, ...(retired ? { automaticRuleId: id2 } : {}),
        rules: [{ ruleId: id1, ...card([local], { shortcut: left.shortcut, active: left.active, websites: left.web.spec }) },
          { ruleId: id2, ...card([local], { shortcut: right.shortcut, active: right.active, websites: right.web.spec }) }] };
      for (const command of [primary, secondary]) for (const [index, url] of urls.entries()) {
        const contributes = item => item.active && (!item.shortcut || item.shortcut === command) && item.web.expected[index];
        const expected = [...(contributes(left) ? [id1] : []), ...(!retired && contributes(right) ? [id2] : [])];
        const result = plan(config, command, url);
        assert.deepEqual(result?.matchedRuleIds ?? [], expected);
        const expectedGroups = dedup && expected.length ? [expected] : expected.map(id => [id]);
        assert.deepEqual(result?.outputs.map(output => output.ruleIds) ?? [], expectedGroups);
        count++;
      }
    }
  }
  assert.equal(count, 21600);
  return { count, model: 'two cards with a common Local destination; 30 modes per card, two roles for the second card, two dedup values, two commands, three URL classes' };
});

await check('E-ROOT-REPRESENTATION', async () => {
  const state = setup();
  const preferences = await state.apply(configJson([card([folder, general, root])]));
  const original = plan(preferences);
  const base = { provider: 'google', accountId: 'qa-drive' };
  const bindings = [
    { target: base, destination: { ...base, location: 'general-cloud', fallbackReason: 'REDOWN_FOLDER_PENDING' } },
    { target: base, destination: { ...base, location: 'general-cloud' } },
    { target: base },
  ];
  const bound = bindBasicScreenshotPlan(original, bindings);
  assert.equal(original.outputs.length, 3);
  assert.equal(bound.plan.outputs.length, 2);
  assert.equal(bound.plan.outputs.some(item => item.target.location === undefined), true);
  return { claims: 3, boundOutputs: 2, legacyRootSeparate: true, scope: 'plan only; upload count unobserved' };
});

await check('E-ORIGINAL-PLAN', async () => {
  const state = setup();
  const first = await state.change('select-default', { target: local });
  const admitted = plan(first);
  await state.apply(configJson([card([general])], { defaultRule: 0 }));
  const next = plan(await state.read());
  assert.equal(admitted.outputs[0].target.provider, 'local');
  assert.equal(next.outputs[0].target.provider, 'google');
  assert.ok(Object.isFrozen(admitted));
  const oneOff = plan(await state.read(), primary, 'https://example.test/', local);
  assert.equal(oneOff.configurationVersion, null);
  assert.deepEqual(oneOff.matchedRuleIds, []);
  assert.equal(oneOff.outputs[0].target.provider, 'local');
  return { admittedUnchanged: true, laterPlanUsesImport: true, oneOffIndependent: true, scope: 'planner only; no capture or retry executed' };
});

console.log(JSON.stringify({ revision: process.argv[3] ?? null, results }, null, 2));
if (results.some(item => item.status === 'FAIL')) process.exitCode = 1;
