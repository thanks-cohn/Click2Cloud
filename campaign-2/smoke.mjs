import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const base = process.argv[2];
const mod = (name) => import(pathToFileURL(base + '/' + name + '.mjs'));
const { createOperations, sha256, unpackBytes } = await mod('operations');
const { providerPositions } = await mod('destinations');
const { createGoogle } = await mod('google');
const manifest = JSON.parse(readFileSync(base + '/manifest.json'));
const google = createGoogle({ registration: manifest.oauth2, identity: { getAuthToken() {} } });
assert.equal(google.status().state, 'disconnected');
assert.ok(providerPositions({}).some((x) => x.ready && x.enabled && x.provider === 'local'));
const target = providerPositions({}, { 'general-cloud': { accountId: 'customer' } }).find(
  (x) => x.id === 'general-cloud',
);
assert.ok(target.ready);
const data = 'data:image/png;base64,iVBORw0KGgo=';
assert.throws(() => unpackBytes('data:image/png;base64,YWJj', true));
for (const kind of ['screenshot', 'native']) {
  for (const uncertain of [false, true]) {
    let journal = {};
    const ops = createOperations(
      {
        get: async () => structuredClone(journal),
        set: async (v) => Object.assign(journal, structuredClone(v)),
      },
      {},
      {
        extensionId: 'mini',
        outcome() {},
        google: {
          async publish(out, bytes, mark) {
            await mark({ providerStage: 'submitted' });
            if (uncertain) throw Error('lost acknowledgement');
            assert.equal(out.sha256, await sha256(bytes));
            return { objectId: 'verified' };
          },
        },
      },
    );
    const row = await ops.run(
      kind,
      1,
      async () => ({ data, name: 'example.png', claims: [[]], targets: [target] }),
      kind === 'native' ? 'google' : 'screenshot',
    );
    assert.equal(row.outputs[0].state, uncertain ? 'uncertain' : 'complete');
  }
}
console.log(
  'PASS registered/disconnected auth, Local and Google routing, PNG guard, mocked native and screenshot verified vs uncertain',
);
