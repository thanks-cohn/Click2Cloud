// Isolate the exact preparation function, with synthetic state and no provider calls.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const current = '2dcbcba4bb4a6b7801605cb47071bcdb940279b0';
const diagnostic = 'b205c7c82828fa7a53111d10e6883937b1555549';
const scenario = [
  ['sibling despite pending state', 'Study/', true, 'unfinished', true, 'READY', 'READY'],
  ['live-ready clean root', '', false, null, true, 'READY', 'READY'],
  ['live-ready terminal or dangling pointer plus product flag', '', true, null, true, 'NO_PENDING_SETUP', 'READY'],
  ['root with unfinished pointer', '', true, 'unfinished', true, 'SETUP_PENDING', 'READY'],
  ['preflight authorization revoked', '', true, 'unfinished', false, 'AUTHORIZATION_REVOKED', 'AUTHORIZATION_REVOKED'],
  ['genuine incomplete setup', '', true, 'unfinished', true, 'SETUP_PENDING', 'WORKER_SETUP_REQUIRED'],
];
const result = [];
for (const revision of [current, diagnostic]) {
  const source = execFileSync('git', ['show', revision + ':extension/background.mjs'], { encoding: 'utf8' });
  const start = source.indexOf('async function prepareCloudflareSave(');
  const end = source.indexOf('\nasync function isCurrentCloudflareRoute(', start);
  assert(start >= 0 && end > start);
  for (const [name, prefix, flag, pointer, authority, baseline, alternate] of scenario) {
    const trace = [];
    const run = vm.runInNewContext('(' + source.slice(start, end) + ')', {
      readCurrent: async () => ({ product: { cloudflare: { pending: flag ? ['fixture'] : [] } } }),
      cf_default: () => true,
      redownRoot: accountId => ({ accountId, prefix: '' }),
      targetKey: value => value.accountId + '/' + value.prefix,
      api: { resumeCloudflare: async () => (trace.push('resume'), { state: 'pending', code: 'SETUP_PENDING' }) },
      cloudflare: {
        pendingInitialization: async () => (trace.push('pointer'), pointer ? { idempotencyKey: pointer } : null),
        admitInitialization: async () => (trace.push('admit'), { state: 'pending' }),
        ensureSaveReady: async (_, opts) => (trace.push('ordinary'), {
          code: !(await opts.authorize()) ? 'AUTHORIZATION_REVOKED'
            : name === 'genuine incomplete setup' ? 'WORKER_SETUP_REQUIRED' : 'READY'
        })
      }
    });
    const actual = await run({ accountId: 'fixture', prefix }, { authorize: async () => authority });
    assert.equal(actual.code, revision === current ? baseline : alternate, name);
    result.push({ revision, scenario: name, code: actual.code, trace });
  }
}
process.stdout.write(JSON.stringify(result, null, 2) + '\n');
