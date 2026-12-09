// The runner appends the exact, hash-pinned prepareCloudflareSave declaration.
import assert from 'node:assert/strict';

let fixture;
let trace;
const readCurrent = async () => (trace.push('current'), {product: {cloudflare: {pending: fixture.flag ? ['fixture'] : []}}});
const targetKey = ({accountId, prefix}) => accountId + '/' + prefix;
const redownRoot = accountId => ({accountId, prefix: ''});
const cf_default = () => true;
const api = {resumeCloudflare: async () => (trace.push('resume'), {state: 'pending', code: 'SETUP_PENDING'})};
const cloudflare = {
  pendingInitialization: async () => (trace.push('pointer'), fixture.pointer ? {idempotencyKey: 'synthetic'} : null),
  admitInitialization: async () => (trace.push('admit'), {state: 'pending'}),
  ensureSaveReady: async () => (trace.push('ordinary'), {code: 'READY'}),
};
const outcomes = [];
for (const [name, prefix, flag, pointer, approved, code, steps] of [
  ['sibling with pending setup', 'Study/', true, true, true, 'READY', ['current', 'ordinary']],
  ['clean root', '', false, false, true, 'READY', ['current', 'pointer', 'ordinary']],
  ['root with stale flag', '', true, false, true, 'NO_PENDING_SETUP', ['current', 'pointer', 'authorize', 'admit', 'pointer', 'current']],
  ['root with pending setup', '', true, true, true, 'SETUP_PENDING', ['current', 'pointer', 'authorize', 'resume']],
  ['authorization revoked', '', true, true, false, 'AUTHORIZATION_REVOKED', ['current', 'pointer', 'authorize']],
]) {
  fixture = {flag, pointer};
  trace = [];
  const actual = await prepareCloudflareSave({accountId: 'fixture', prefix}, {authorize: async () => (trace.push('authorize'), approved)});
  assert.equal(actual.code, code, name);
  assert.deepEqual(trace, steps, name);
  outcomes.push({name, code, trace});
}
console.log(JSON.stringify(outcomes));
