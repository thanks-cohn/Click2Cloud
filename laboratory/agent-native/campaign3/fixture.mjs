import assert from 'node:assert/strict';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { createCurrentStore } from '../src/persistence/current-store.mjs';

globalThis.IDBKeyRange = IDBKeyRange;

export function currentFixture() {
  const indexedDB = new IDBFactory();
  let fault = '';
  const open = () => createCurrentStore({
    indexedDB, dbName: 'campaign-iii', clock: () => 1700000000000,
    fault(stage) {
      if (stage === fault) throw Object.assign(Error('Synthetic boundary'), { code: 'FIXTURE_FAULT' });
    },
  });
  // Read backing records with a separate connection and no production decoder.
  async function row(id) {
    const request = indexedDB.open('campaign-iii');
    const db = await result(request);
    try {
      return (await result(db.transaction('state').objectStore('state').get(id)))?.value ?? null;
    } finally {
      db.close();
    }
  }
  return { open, row, fault: stage => { fault = stage; } };
}

function result(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function witness(event) {
  console.log(JSON.stringify(event));
}

export async function eventually(read) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const value = await read();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 2));
  }
  assert.fail('Expected bounded readback');
}
