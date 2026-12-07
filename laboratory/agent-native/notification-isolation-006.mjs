// Exercise the existing screenshot owner while its optional notification port is absent, faulty or delayed.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const runtime = resolve(process.argv[2] ?? '.');
const pin = process.argv[3];
if (!/^[0-9a-f]{40}$/.test(pin ?? '')) throw Error('Supply the expected exact source commit as the second argument');
const git = (...args) => execFileSync('git', args, { cwd: runtime, encoding: 'utf8' }).trim();
if (git('rev-parse', 'HEAD') !== pin || git('status', '--porcelain', '--untracked-files=all')) {
  throw Error('Use the clean runtime checkout at the expected revision');
}
const load = path => import(pathToFileURL(join(runtime, path)).href);
const { BUILD_INFO } = await load('dist/click2cloud/src/build-info.mjs');
assert.equal(BUILD_INFO.revision, pin);
assert.equal(BUILD_INFO.productVersion,JSON.parse(git('show',pin+':package.json')).version);
assert.equal(BUILD_INFO.extensionVersion,JSON.parse(git('show',pin+':extension/manifest.json')).version);
const { createScreenshotCapture } = await load('src/screenshot/capture.mjs');
const { createScreenshotRules } = await load('src/screenshot/rules.mjs');
const { selectScreenshotQuote } = await load('extension/screenshot-quotes.mjs');
const command = 'screenshot.capture.alt-q';
const png = await readFile(join(runtime, 'tests/fixtures/images/picture.png'));
const hash = data => createHash('sha256').update(data).digest('hex');
const digest = hash(png);
const root = await mkdtemp(join(tmpdir(), 'redown-notice-fixture-'));
const tab = { id: 11, windowId: 2, url: 'https://fixture.example/observe' };
const event = () => ({ addListener() {}, removeListener() {} });
const cases = [];
const result = { runtimeRevision: pin, build: BUILD_INFO, fixtureSha256: digest, cases,
  evidenceClass: 'controlled screenshot runner and filesystem readback; synthetic Chrome and notification ports' };

async function host(notify) {
  const records = new Map();
  const files = new Map();
  const saved = {};
  const storage = {
    async get(key) { return { [key]: structuredClone(saved[key]) }; },
    async set(values) { Object.assign(saved, structuredClone(values)); },
  };
  const rules = createScreenshotRules({ storage, authorizeTarget: async target => assert.deepEqual(target, { provider: 'local' }) });
  await rules.change('select-default', { target: { provider: 'local' }, expectedRepresentative: null });
  const runner = createScreenshotCapture({
    chrome: {
      windows: { getLastFocused: async () => ({ id: 2, type: 'normal', focused: true }), onFocusChanged: event() },
      tabs: { query: async () => [tab], onActivated: event(), onUpdated: event(), onRemoved: event(), onReplaced: event(),
        captureVisibleTab: async () => 'data:image/png;base64,' + png.toString('base64') },
      webNavigation: { getFrame: async () => ({ documentId: 'fixture', url: tab.url, documentLifecycle: 'active' }),
        onCommitted: event(), onHistoryStateUpdated: event() },
    },
    rules,
    uploader: { async deliver({ output, image, operationId }) {
      const destination = join(root, output.outputId + '.png');
      await writeFile(destination, Buffer.from(await image.arrayBuffer()), { flag: 'wx' });
      files.set(operationId, destination);
      return { outputId: output.outputId, state: 'confirmed' };
    } },
    notify, reportResult: notify,
    record(snapshot) { records.set(snapshot.plan.operationId, structuredClone(snapshot)); },
  });
  async function readback(id) {
    const receipt = records.get(id);
    assert.ok(files.has(id), 'missing fixture delivery for ' + receipt?.code);
    const bytes = await readFile(files.get(id));
    assert.equal(receipt.state, 'confirmed');
    assert.equal(receipt.outputs.length, 1);
    assert.equal(receipt.outputs[0].state, 'confirmed');
    assert.equal(hash(bytes), digest);
    return { terminal: receipt.state, actualBytes: bytes.length, actualSha256: hash(bytes) };
  }
  return { runner, records, files, readback };
}

try {
  let quote;
  const presentation = [
    ['unavailable-default', undefined],
    ['missing-artwork', () => { throw Object.assign(Error('fixture artwork missing'), { code: 'ENOENT' }); }],
    ['rejected-renderer', async () => { throw Error('fixture renderer failed'); }],
    ['invalid-quote-data', () => { quote = selectScreenshotQuote(() => 0.3, { quotes: [null, '', 1] }); }],
  ];
  for (const [name, notify] of presentation) {
    const { runner, readback } = await host(notify);
    const outcome = await runner.start(command, tab);
    if (name === 'invalid-quote-data') assert.equal(quote, 'Yoink');
    cases.push({ name, status: 'PASS', ...await readback(outcome.plan.operationId),
      ...(name === 'invalid-quote-data' ? { fallbackQuote: quote } : {}) });
  }
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const waiting = [];
  let reached;
  const bothWaiting = new Promise(resolve => { reached = resolve; });
  const { runner, readback, files } = await host(job => {
    if (waiting.length >= 2) return undefined;
    waiting.push(job.plan.operationId);
    if (waiting.length === 2) reached();
    return gate;
  });
  const held = [runner.start(command, tab), runner.start(command, tab)];
  let settled = 0;
  for (const capture of held) void capture.then(() => { settled++; });
  try {
    await Promise.race([bothWaiting, delay(2000).then(() => { throw Error('fixture did not reach both notification ports'); })]);
    const finishedEffects = await Promise.all(waiting.map(readback));
    const third = await runner.start(command, tab);
    const thirdEffect = third.state === 'confirmed' ? await readback(third.plan.operationId) : undefined;
    const delayed = { name: 'two-delayed-presentation-ports', status: third.code === 'SCREENSHOT_BUSY' ? 'FAIL' : 'PASS',
      finishedEffects, thirdState: third.state, thirdCode: third.code, thirdEffect, settledBeforeRelease: settled, filesBeforeRelease: files.size };
    cases.push(delayed);
    if (delayed.status === 'FAIL') {
      assert.equal(files.size, 2);
      result.finding = 'A pending notification promise retains each active screenshot slot after receipt and delivery finish.';
    } else {
      assert.equal(settled, 2);
      assert.equal(files.size, 3);
      assert.ok(thirdEffect);
    }
  } finally {
    release();
    await Promise.all(held);
  }
  const next = await runner.start(command, tab);
  cases.push({ name: 'after-release', status: 'PASS', ...await readback(next.plan.operationId) });
  result.status = cases.some(item => item.status === 'FAIL') ? 'FAIL' : 'PASS';
  process.exitCode = result.status === 'FAIL' ? 1 : 0;
} catch (error) {
  result.status = 'ERROR';
  result.error = error.message;
  process.exitCode = 2;
} finally {
  await rm(root, { recursive: true, force: true });
  console.log(JSON.stringify(result, null, 2));
}
