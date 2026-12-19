import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { createGooglePublication, driveFileScope } from '../../../redown-mini/offline/google-publication.mjs';

const frozen = JSON.parse(await readFile(new URL('../campaign9/vectors.json', import.meta.url)));
const catalog = JSON.parse(await readFile(new URL('./google-vectors.json', import.meta.url)));
const bytes = new Uint8Array(await readFile(new URL('../../../' + frozen.fixture.path, import.meta.url)));
const digest = data => createHash('sha256').update(data).digest('hex');
assert.equal(digest(bytes), frozen.fixture.sha256);
const outputId = frozen.fixture.captureId + '-1';
const name = 'Screenshot-' + outputId + '.png';
const documentId = 'fixture-google-file';
const session = 'https://www.googleapis.com/upload/drive/v3/files?upload_id=fixture-session';
const packet = (body, headers) => new Response(JSON.stringify(body), { headers });

function fixture(id) {
  const folder = ['X-GOOGLE-MANAGED', 'X-GOOGLE-WRONG-PARENT'].includes(id);
  const lost = ['IX-GOOGLE-LOST', 'IX-GOOGLE-MANY', 'X-GOOGLE-INCOMPLETE'].includes(id);
  const plan = {
    outputId, name, accountId: 'fixture-account',
    location: folder ? 'redown-folder' : 'general-cloud', parentId: folder ? 'fixture-managed-parent' : 'root',
    length: bytes.length, sha256: frozen.fixture.sha256
  };
  const effects = [], grants = [];
  const journal = new Map();
  let storedBytes;
  let revoked = false;
  let starts, release;
  const starting = new Promise(resolve => { starts = resolve; });
  const held = new Promise(resolve => { release = resolve; });
  const make = () => createGooglePublication({
    authorize: async (candidate, action) => {
      assert.deepEqual(candidate, plan);
      grants.push(action);
      return {
        scope: driveFileScope, action, outputId, parentId: plan.parentId, token: 'fixture-token',
        accountId: id === 'IX-GOOGLE-CHANGED' ? 'another-fixture-account' : plan.accountId,
        current: () => !revoked
      };
    },
    journal: {
      get: async key => {
        const row = structuredClone(journal.get(key));
        if (id !== 'X-GOOGLE-MANAGED' || !row) return row;
        return Object.fromEntries(Object.entries(row).reverse());
      },
      insert: async (key, row) => {
        assert.equal(key, outputId);
        if (journal.has(key)) return false;
        journal.set(key, row);
        return true;
      },
      replace: async (key, prior, row) => {
        assert.equal(key, outputId);
        if (!isDeepStrictEqual(journal.get(key), prior)) return false;
        journal.set(key, row);
        if (id === 'X-GOOGLE-REVOKED' && row.stage === 'submitted') revoked = true;
        return true;
      }
    },
    request: async (raw, options) => {
      const url = new URL(raw);
      const method = options.method ?? 'GET';
      assert.equal(url.origin, 'https://www.googleapis.com');
      assert.deepEqual([options.headers.Authorization, options.redirect, options.credentials],
        ['Bearer fixture-token', 'error', 'omit']);
      assert.ok(options.signal instanceof AbortSignal);
      effects.push(method);
      if (method === 'POST') {
        assert.equal(journal.get(outputId).stage, 'reserved');
        assert.equal(url.pathname, '/upload/drive/v3/files');
        assert.equal(url.searchParams.get('uploadType'), 'resumable');
        assert.deepEqual(JSON.parse(options.body), { name, mimeType: 'image/png', parents: [plan.parentId] });
        if (id === 'X-GOOGLE-RACE') {
          starts();
          await held;
        }
        return packet({}, { location: id === 'X-GOOGLE-SESSION'
          ? 'https://wrong.example.test/upload/drive/v3/files' : session });
      }
      if (method === 'PUT') {
        assert.equal(raw, session);
        assert.equal(journal.get(outputId).stage, 'submitted');
        assert.equal(options.headers['Content-Range'], 'bytes 0-' + (bytes.length - 1) + '/' + bytes.length);
        storedBytes = new Uint8Array(options.body);
        assert.equal(digest(storedBytes), frozen.fixture.sha256);
        if (lost) throw new Error('simulated lost response after fixture accepted input');
        return packet({ id: documentId });
      }
      assert.equal(method, 'GET');
      assert.equal(grants.at(-1), 'read');
      if (url.searchParams.has('q')) {
        assert.equal(url.searchParams.get('q'), "'" + plan.parentId + "' in parents and trashed = false and name = '" + name + "'");
        assert.equal(url.searchParams.get('pageSize'), '2');
        return packet({ files: [{ id: documentId }, ...(id === 'IX-GOOGLE-MANY' ? [{ id: 'extra-fixture-file' }] : [])],
          incompleteSearch: id === 'X-GOOGLE-INCOMPLETE' });
      }
      assert.equal(url.pathname, '/drive/v3/files/' + documentId);
      if (url.searchParams.get('alt') === 'media') {
        const body = new Uint8Array(storedBytes);
        if (id === 'IX-GOOGLE-WRONG') body[0] ^= 1;
        return new Response(body);
      }
      if (!lost) {
        assert.equal(journal.get(outputId).stage, 'acknowledged');
        assert.equal(journal.get(outputId).objectId, documentId);
      }
      return packet({
        id: documentId, name, size: String(bytes.length), trashed: false,
        ...(folder ? {
          parents: [id === 'X-GOOGLE-WRONG-PARENT' ? 'wrong-parent' : plan.parentId],
          sha256Checksum: frozen.fixture.sha256
        } : {})
      });
    }
  });
  return { make, plan, effects, journal, release, starting };
}

const tuple = (outcome, fixture) => [
  outcome.state, outcome.code, fixture.effects.filter(method => method === 'PUT').length,
  outcome.verification ?? null
];

const vectors = [...frozen.vectors.filter(row => row.id.startsWith('IX-GOOGLE-')), ...catalog.additional];
for (const row of vectors) {
  test(row.id, async () => {
    const f = fixture(row.id);
    const work = f.make().publish(f.plan, bytes);
    if (row.id === 'X-GOOGLE-RACE') {
      try {
        await f.starting;
        const losing = await f.make().publish(f.plan, bytes);
        assert.equal(losing.state, 'unknown');
        assert.equal(f.effects.filter(method => method === 'POST').length, 1);
      } finally {
        f.release();
      }
    }
    const observed = await work;
    if (row.id === 'X-GOOGLE-INCOMPLETE') {
      assert.deepEqual(tuple(observed, f), ['unknown', 'PROVIDER_NETWORK', 1, null]);
      assert.deepEqual(tuple(await f.make().reconcile(f.plan), f), row.expected);
    } else {
      assert.deepEqual(tuple(observed, f), row.expected);
    }
    if (row.later) {
      assert.deepEqual(tuple(await f.make().reconcile(f.plan), f), row.later);
    }
    const before = [...f.effects];
    await f.make().publish(f.plan, bytes);
    assert.deepEqual(f.effects, before, 'never resubmit after durable reservation');
    assert.doesNotMatch(JSON.stringify([...f.journal]), /fixture-token|fixture-session/);
  });
}
