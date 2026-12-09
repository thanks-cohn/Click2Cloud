import assert from 'node:assert/strict';
import {AUTH_SCOPES, basicAuthKey, createAuth} from '../src/basic/lib/auth.js';
import {createScreenshotConnections} from '../src/screenshot/connections.mjs';
import {createManifestService, createManifestStore} from '../src/manifest/service.mjs';
import {exportMenuManifest} from '../src/manifest/export.mjs';
import {qaFixture} from './fixtures/menu-manifest.mjs';
import {currentFixture, witness} from './campaign-v-current.mjs';
import {retryableTransferCode, transferOutcomeClass, transferRetryDelay} from '../src/chrome/transfer-outcome.mjs';

async function googleLifetime() {
  for (const [scenario, restart, lapse, camera, fault, expected, counts] of [
    ['same-owner', false, 3600000, false, 'missing', 'READY', [0, 1, 0]],
    ['same-owner-camera', false, 3600000, true, 'missing', 'READY', [0, 1, 0]],
    ['replacement-missing', true, 6000, false, 'missing', 'AUTH_REQUIRED', [4, 0, 0]],
    ['replacement-missing-camera', true, 6000, true, 'missing', 'AUTH_REQUIRED', [4, 0, 0]],
    ['replacement-available', true, 6000, true, 'none', 'READY', [1, 1, 0]],
    ['expired-401', false, 31000, true, '401', 'READY', [1, 2, 1]],
    ['forbidden-403', false, 31000, true, '403', 'AUTH_REVOKED', [0, 1, 0]],
    ['probe-network', false, 31000, true, 'network', 'AUTH_NETWORK', [0, 1, 0]],
    ['account-change', true, 6000, false, 'account', 'AUTH_ACCOUNT_CHANGED', [1, 1, 0]],
    ['explicit-logout', false, 6000, true, 'logout', 'AUTH_SIGNED_OUT', [0, 0, 0]],
  ]) {
    const key = basicAuthKey('google');
    const state = {};
    const calls = [0, 0, 0];
    let now = 1700000000000;
    let faultActive = 'none';
    const storage = {
      get: async keys => Object.fromEntries((Array.isArray(keys) ? keys : [keys])
        .filter(name => Object.hasOwn(state, name)).map(name => [name, structuredClone(state[name])])),
      set: async changes => Object.assign(state, structuredClone(changes)),
    };
    const chrome = {storage: {local: storage}, runtime: {
      getManifest: () => ({oauth2: {client_id: 'synthetic-client'}}),
    }, identity: {
      async getAuthToken({interactive}) {
        if (!interactive) calls[0]++;
        if (!interactive && faultActive === 'missing') throw Error('User interaction required');
        return {token: interactive ? 'synthetic-initial' : 'synthetic-passive', grantedScopes: AUTH_SCOPES.google};
      },
      async removeCachedAuthToken({token}) {
        assert.equal(token, 'synthetic-initial');
        calls[2]++;
      },
    }};
    const fetch = async (url, options) => {
      assert.equal(url, 'https://www.googleapis.com/drive/v3/about?fields=user(permissionId)');
      assert.equal(options.method, 'GET');
      calls[1]++;
      if (faultActive === 'network') throw Error('Synthetic network error');
      if (faultActive === '401' && options.headers.Authorization.endsWith('synthetic-initial')) return new Response(null, {status:401});
      if (faultActive === '403') return new Response(null, {status:403});
      return Response.json({user: {permissionId: faultActive === 'account' ? 'other' : 'synthetic-account'}});
    };
    const trustedStorage = async () => {};
    const open = () => createAuth({chrome, fetch, now: () => now, trustedStorage});
    let auth = open();
    assert.equal((await auth.connect('google')).ready, true);
    const stored = structuredClone(state[key]);
    assert.equal(Object.hasOwn(stored, 'accessToken'), false);
    assert.equal(Object.hasOwn(stored, 'refreshToken'), false);
    calls.fill(0);
    now += lapse;
    if (restart) auth = open();
    faultActive = fault;
    if (fault === 'logout') await auth.logout('google');
    if (camera) {
      const before = structuredClone(state);
      const choices = await createScreenshotConnections({chrome, trustedStorage, basicConnection:auth.screenshotConnection}).choices();
      assert(choices.some(choice => choice.target.provider === 'local'));
      assert.deepEqual(state, before);
      assert.deepEqual(calls, [0, 0, 0]);
    }
    const status = await auth.snapshot('google');
    assert.equal(status.reason, expected);
    assert.equal(status.connected, fault !== 'logout');
    assert.equal(status.ready, expected === 'READY');
    assert.deepEqual(calls, counts);
    if (fault !== 'logout') assert.deepEqual(state[key], stored);
    else assert.equal(state[key].signedOut, true);
    witness({scenario, restart, camera, reason: status.reason, phase:status.phase, connected:state[key].connected,
      preferenceChanged:false, passiveCalls:calls[0], identityProbes:calls[1], tokenEvictions:calls[2],
      savedBytesVerified:false});
  }
}

async function manifestUndo() {
  for (const scenario of ['undo-control', 'second-failure', 'second-success', 'preference-control']) {
    const fixture = currentFixture();
    let privateState;
    let nativeCalls = 0;
    let prefs = {showUploads:true};
    const store = createManifestStore({
      load: async () => privateState,
      save: async value => { privateState = structuredClone(value); },
    });
    let current;
    const open = () => {
      current = fixture.open();
      return createManifestService({
        current, store,
        locations: {inspect: async targets => targets.map(target => ({target,ready:true})), plan: async () => []},
        authorize: async () => true, confirm: async () => true,
        applyCurrent: async () => { nativeCalls++; return {state:'completed'}; },
        preferences: {read: async () => structuredClone(prefs),
          write: async value => { prefs = structuredClone(value); return true; }},
        version: '1.0.17',
      });
    };
    const stage = async (host, actor, id, alternate = false) => {
      const draft = await host.invoke('previewMenuManifest', {
        json: JSON.stringify(exportMenuManifest(qaFixture({extra:alternate}), '3.35.17',
          scenario === 'preference-control' ? {showUploads:false} : undefined)),
      }, actor);
      const preview = await host.invoke('inspectManifestBindings', {draftId:draft.id,
        ...(scenario === 'preference-control' ? {options:{policy:'replace-all',replaceIds:[]}} : {})}, actor);
      return {draftId:draft.id, previewToken:preview.preview.token,
        expectedRevision:preview.preview.expectedRevision,idempotencyKey:id,partial:false};
    };
    let host = open();
    const first = await stage(host, 'actor-a', 'first');
    await host.invoke('commitMenuManifest', first, 'actor-a');
    assert.equal((await fixture.row('product')).revision, 1);
    const firstRetry = await fixture.row('retry:actor-a:manifest:first');
    assert.equal(firstRetry.after, 1);
    assert.equal(nativeCalls, 1);
    let secondState = 'NOT_RUN';
    if (scenario.startsWith('second')) {
      const second = await stage(host, 'actor-b', 'second', true);
      if (scenario === 'second-failure') {
        fixture.fault('beforeCommit');
        await assert.rejects(host.invoke('commitMenuManifest', second, 'actor-b'), {code:'FIXTURE_FAULT'});
        fixture.fault('');
        assert.equal(await fixture.row('retry:actor-b:manifest:second'), null);
        assert.equal((await fixture.row('product')).revision, 1);
        assert.deepEqual(await fixture.row('retry:actor-a:manifest:first'), firstRetry);
        secondState = 'PRECOMMIT_FAILED';
      } else {
        await host.invoke('commitMenuManifest', second, 'actor-b');
        assert.equal((await fixture.row('retry:actor-b:manifest:second')).after, 2);
        assert.equal((await fixture.row('product')).revision, 2);
        secondState = 'COMMITTED';
      }
      assert.equal(privateState.undo.idempotencyKey, 'actor-b:manifest:second');
    }
    if (scenario === 'preference-control') assert.deepEqual(prefs, {showUploads:false});
    await current.close();
    host = open();
    const revision = (await fixture.row('product')).revision;
    const undo = {expectedRevision:revision,idempotencyKey:'undo'};
    if (secondState === 'PRECOMMIT_FAILED') {
      await assert.rejects(host.invoke('undoMenuManifest', undo, 'actor-a'), {code:'REVISION_CONFLICT'});
      assert.equal((await fixture.row('product')).revision, revision);
      assert.equal(nativeCalls, 1);
    } else {
      await host.invoke('undoMenuManifest', undo, scenario === 'second-success' ? 'actor-b' : 'actor-a');
      assert.equal((await fixture.row('product')).revision, revision + 1);
      assert.equal(privateState.undo, null);
      if (scenario === 'preference-control') assert.deepEqual(prefs, {showUploads:true});
    }
    const finalRevision = (await fixture.row('product')).revision;
    await current.close();
    witness({scenario, firstReceiptRetained:!!(await fixture.row('retry:actor-a:manifest:first')),
      secondState, restarted:true, beforeUndoRevision:revision, afterUndoRevision:finalRevision,
      undo:secondState === 'PRECOMMIT_FAILED' ? 'REVISION_CONFLICT' : 'COMMITTED',
      nativeCalls, preferenceRestored:scenario === 'preference-control'});
  }
}

function transferOutcomes() {
  for (const [scenario, state, code, outcome, retryable, attempt, retryAfter, random, delay] of [
    ['verified-precedes-throttle', 'verified', 'HTTP_429', 'verified', true, 1, 0, 0.5, 250],
    ['uncertain-precedes-retry', 'uncertain', 'HTTP_503', 'uncertain-publication', true, 4, 0, 0.5, 2000],
    ['throttled-respects-server', 'failed', 'HTTP_429', 'throttled', true, 1, 900, 0, 900],
    ['transient-caps-before-jitter', 'failed', 'HTTP_503', 'transient', true, 20, -1, 0.9, 9600],
    ['revoked-precedes-auth', 'failed', 'AUTH_REVOKED', 'revoked', false, 2, 1.5, 0.5, 500],
    ['unknown-partial', 'partial', 'UNKNOWN', 'partial', false, 1, undefined, 0.5, 250],
  ]) {
    const observed = transferOutcomeClass(state, code);
    const allowsRetry = retryableTransferCode(code);
    const delayMs = transferRetryDelay(attempt, retryAfter, () => random);
    assert.deepEqual([observed, allowsRetry, delayMs], [outcome, retryable, delay]);
    witness({scenario, outcome:observed, allowsRetry, delayMs});
  }
}

const scenarios = {'google-lifetime':googleLifetime,'manifest-undo-displacement':manifestUndo,
  'transfer-outcomes':transferOutcomes};
const key = process.argv[2];
assert(Object.hasOwn(scenarios,key));
await scenarios[key]();
