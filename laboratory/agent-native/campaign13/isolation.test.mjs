import { test } from 'node:test';
import assert from 'node:assert/strict';
import { observation } from '../../../redown-mini/src/observation.mjs';
import { createMenu } from '../../../redown-mini/src/browser.mjs';
import { defaultLocalDownloads, defaultGoogleDrive } from '../../../redown-mini/src/destinations.mjs';

function profile() {
  const windows = new Map(), updates = [], observations = [];
  let created = 0, contexts = [];
  const url = 'chrome-extension://test/observation.html';
  const api = {
    runtime: { getURL: () => url, getContexts: async () => contexts, sendMessage: async () => {} },
    windows: {
      getAll: async () => [...windows.values()],
      get: async id => windows.get(id),
      async create({ type, url, focused }) {
        let id = ++created;
        windows.set(id, { id, type, focused, state: 'normal', tabs: [{ id: 8, url }] });
        return {id};
      },
      async update(id, patch) {
        updates.push([id, patch]);
        Object.assign(windows.get(id), patch);
      },
    },
  };
  const boot = () => observation(api, { observe(id, mode) { observations.push([id, mode]); return { id, mode }; } });
  return { api, boot, windows, updates, observations, register(id) { contexts = [{windowId: id}]; } };
}

test('multi-shelf coalescing, delayed registration, minimized restart, X, no status mutations', async () => {
  const p = profile();
  let w = p.boot();
  assert.equal(await w.sync('state'), 'closed');
  await Promise.all(Array.from({length: 14}, () => w.sync('open')));
  await w.sync('raise');
  assert.equal(p.windows.size, 1);
  p.windows.get(1).focused = false;
  assert.equal(await w.sync('state'), 'restored');
  assert.equal(p.updates.length, 0);
  await w.sync('raise');
  assert.equal(await w.sync('minimize'), 'minimized');
  w = p.boot();
  assert.equal(await w.sync('state'), 'minimized');
  assert.equal(await w.sync('restore'), 'restored');
  assert.equal(p.windows.size, 1);
  const sender = {tab:{id:8,windowId:1}};
  assert.equal((await w.sync('mode', {mode:'UNCAPPED'}, sender)).mode, 'UNCAPPED');
  assert.equal(p.observations.filter(([id, mode]) => mode).length, 1);
  p.windows.clear();
  assert.equal(await w.sync('state'), 'closed');
  assert.equal(await w.sync('restore'), 'closed');
  assert.equal(p.windows.size, 0);
  assert.equal(await w.sync('open'), 'restored');
  assert.ok(p.windows.has(2));
});

test('ambiguous, navigated or stale identities never create or target an unrelated window', async () => {
  const p = profile(), w = p.boot();
  await w.sync('open');
  p.windows.set(2, {...p.windows.get(1), id:2});
  await assert.rejects(w.sync('minimize'), /AMBIGUOUS/);
  p.windows.delete(2);
  p.register(1);
  p.windows.get(1).type = 'normal';
  await assert.rejects(w.sync('raise'), /UNKNOWN/);
  p.windows.get(1).type = 'popup';
  p.windows.get(1).tabs.push({id:99,url:'about:blank'});
  await assert.rejects(w.sync('open'), /UNKNOWN/);
  p.windows.clear();
  await assert.rejects(w.sync('open'), /UNKNOWN/);
  assert.equal(p.windows.size + p.updates.length, 0);
});

test('acknowledged projection follows both checkbox revision and current authorization', async () => {
  const titles = [];
  const menu = createMenu({runtime:{},contextMenus:{
    removeAll(done){ titles.length = 0; done(); },
    create(row,done){ titles.push(row.title); done(); },
  }});
  const value = {localDownloads:defaultLocalDownloads(),googleDrive:defaultGoogleDrive()};
  const auth = {'general-cloud':{epoch:1}};
  await menu.project(0,value,auth);
  assert.deepEqual(titles,['Save to Local · ReDown Folder']);
  for (const p of value.googleDrive.positions) p.enabled = true;
  await menu.project(2,value,auth);
  assert.deepEqual(menu.topology(2,value,auth),['redown','general-cloud','redown-folder']);
  assert.deepEqual(titles,['ReDown','Local · ReDown Folder','Google Drive','General Cloud','ReDown Folder']);
  assert.equal(menu.topology(2,value,{}),null);
  await menu.project(2,value,{});
  assert.deepEqual(menu.topology(2,value,{}),['redown']);
  value.localDownloads.positions[1].enabled = false;
  await menu.project(3,value,{});
  assert.deepEqual(menu.topology(3,value,{}),[]);
});

import { consoleControls } from '../../../redown-mini/src/reports.mjs';

test('an explicit console command supersedes a poll and ignores its late reply', async () => {
  const nodes = { 'pop-console': {}, 'console-window': { dataset: {} }, 'console-error': {} };
  const calls = [];
  const before = Object.getOwnPropertyDescriptor(globalThis, 'screen');
  Object.defineProperty(globalThis, 'screen', { configurable: true, value: {availHeight: 880, availWidth: 1200} });
  try {
    const command = consoleControls(id => nodes[id], action =>
      new Promise(resolve => calls.push({ action, resolve })));
    const poll = command('state');
    const raise = command('raise');
    await command('raise');
    await command('state');
    assert.deepEqual(calls.map(c => c.action), ['console.state', 'console.raise']);
    calls[1].resolve('restored');
    await raise;
    calls[0].resolve('closed');
    await poll;
    assert.equal(nodes['console-window'].textContent, 'Minimize Console');
    assert.equal(nodes['pop-console'].disabled, false);
  } finally {
    if (before) Object.defineProperty(globalThis, 'screen', before);
    else delete globalThis.screen;
  }
});
