import test from "node:test";
import assert from "node:assert/strict";
import { createAuth, AUTH_SCOPES, DROPBOX_PREVIEW_SCOPE } from "../src/basic/lib/auth.js";
const NOW = 1700000000000;
const json = (value, status = 200) =>
  new Response(JSON.stringify(value), { status });
function setup({
  id = "dropbox",
  initial,
  expired = false,
  missingScope = false,
  cancelled = false,
  badState = false,
  denied = false,
  revoked = false,
  accountChanged = false,
  noConfig = false,
  noScopeResponse = false,
  noExpiry = false,
  holdFirstToken = false,
  holdPopup = false,
  browserError,
  staleGoogle = false,
  badNamespace = false,
  dropboxPreviewGranted = false,
  badRoot = false,
  distinctRotations = false,
  failProbeAfterExchange = false,
  hangGoogle = false,
  checkTimeoutMs,
  googleLoginTimeoutMs,
  googleRetryWaitMs,
} = {}) {
  let releaseToken, firstTokenStarted, secondTokenStarted;
  const gate = new Promise((resolve) => {
    releaseToken = resolve;
  });
  const waitForToken = new Promise((resolve) => {
    firstTokenStarted = resolve;
  });
  const waitForSecondToken = new Promise((resolve) => {
    secondTokenStarted = resolve;
  });
  let time = NOW, releasePopup, popupStarted;
  const pendingPopup = new Promise(resolve => {releasePopup = resolve;});
  const waitForPopup = new Promise(resolve => {popupStarted = resolve;});
  let exchanges = 0, googleProbes = 0;
  const store = {}, session = {}, statusEvents = [];
  if (initial)
    store["redownRemoteBasicV1:auth:" + id] = {
      connected: true,
      accessToken: "access",
      refreshToken: "refresh",
      expiresAt: expired ? NOW - 1 : noExpiry ? undefined : NOW + 3600000,
      scopes: missingScope ? [] : AUTH_SCOPES[id],
      identity:
        id === "dropbox"
          ? ["account"]
          : id === "onedrive"
            ? ["account", "root"]
            : ["account"],
    };
  const calls = [],
    popups = [],
    native = [],
    levels = [];
  const chrome = {
    storage: {
      local: {
        get: async (key) => ({ [key]: store[key] }),
        set: async (value) => Object.assign(store, value),
        remove: async (key) => {
          delete store[key];
        },
        setAccessLevel: async (level) => levels.push(level),
      },
      session: {
        get: async key => ({[key]: session[key]}),
        set: async value => Object.assign(session, value),
        remove: async key => {delete session[key];},
      },
    },
    runtime: {
      id: "independent",
      getManifest: () => ({
        oauth2: {
          client_id: noConfig
            ? "CONFIGURE_GOOGLE_CLIENT_ID.apps.googleusercontent.com"
            : "123-own.apps.googleusercontent.com",
        },
      }),
    },
    identity: {
      getRedirectURL: (id) => `https://independent.chromiumapp.org/${id}`,
      getAuthToken: async (options) => {
        native.push(options);
        if (hangGoogle) await gate;
        if (browserError || cancelled) throw Error(browserError ?? "The user did not approve access. Private popup details.");
        return {
          token: "google-access",
          grantedScopes: missingScope ? [] : AUTH_SCOPES.google,
        };
      },
      removeCachedAuthToken: async (options) =>
        calls.push({ removed: options.token }),
      launchWebAuthFlow: async (options) => {
        popups.push(options);
        popupStarted();
        if (holdPopup) await pendingPopup;
        if (cancelled) throw Error("The user closed the authorization window. Private popup details.");
        const url = new URL(options.url);
        const redirect = new URL(url.searchParams.get("redirect_uri"));
        redirect.searchParams.set(
          "state",
          badState ? "other-state" : url.searchParams.get("state"),
        );
        redirect.searchParams.set(
          denied ? "error" : "code",
          denied ? "access_denied" : "authorization-code",
        );
        return redirect.href;
      },
    },
  };
  const fetch = async (url, options) => {
    calls.push({ url, options });
    if (url.includes("/oauth2/token") || url.endsWith("/v2.0/token")) {
      const exchange = ++exchanges;
      if (exchange === 2) secondTokenStarted();
      if (holdFirstToken && exchange === 1) {
        firstTokenStarted();
        await gate;
      }
      return json({
        access_token: "new-access",
        refresh_token: distinctRotations ? "rotation-" + exchange : "rotated-refresh",
        expires_in: 3600,
        ...(!noScopeResponse
          ? { scope: missingScope ? "User.Read" : url.includes("dropboxapi")&&dropboxPreviewGranted
            ? [...AUTH_SCOPES.dropbox,DROPBOX_PREVIEW_SCOPE].join(" ")
            : AUTH_SCOPES[url.includes("dropboxapi") ? "dropbox" : "onedrive"].join(" ") }
          : {}),
      });
    }
    if (revoked || (staleGoogle && url.includes("googleapis") && ++googleProbes === 1))
      return json({ secret: "never exposed" }, 401);
    if (failProbeAfterExchange && exchanges === 1) throw TypeError("private connection details");
    const account = accountChanged ? "other-account" : "account";
    if (url.includes("googleapis"))
      return json({ user: { permissionId: account } });
    if (url.endsWith("/files/list_folder")) return json({entries: []});
    if (url.includes("dropboxapi"))
      return json({ account_id: account, root_info: {home_namespace_id: badNamespace ? "1002" : "1001"} });
    return json({ id: url.includes("root?") ? (badRoot ? "other-root" : "root") : account });
  };
  const restart = () => createAuth({
      chrome,
      fetch,
      config: {
        clientIds: noConfig
          ? {}
          : { dropbox: "own-key", onedrive: "own-client" },
      },
      now: () => time,
      onStatus: result => statusEvents.push(result),
      checkTimeoutMs,
      googleLoginTimeoutMs,
      googleRetryWaitMs,
  });
  return {
    auth: restart(),
    restart,
    advance: ms => {time += ms;},
    chrome,
    session,
    statusEvents,
    calls,
    popups,
    native,
    store,
    levels,
    releaseToken,
    waitForToken,
    waitForSecondToken,
    waitForPopup,
    releasePopup,
  };
}
for (const id of ["google", "dropbox", "onedrive"]) {
  test(`${id}: absent OAuth config is not confused with website login`, async () => {
    const f = setup({ id, noConfig: true });
    const status = await f.auth.status(id);
    assert.equal(status.ready, false);
    assert.equal(status.connected, false);
    assert.equal(status.reason, "OAUTH_CONFIG_REQUIRED");
    assert.equal(f.popups.length, 0);
    assert.equal(f.calls.length, 0);
  });
  test(`${id}: valid refresh checks real provider without interactive popup`, async () => {
    const f = setup({ id, initial: true });
    const status = await f.auth.refresh(id);
    assert.equal(status.ready, true);
    assert.equal(status.connected, true);
    assert.equal(status.authorized, true);
    assert.equal(f.popups.length, 0);
    assert.ok(f.native.every((o) => o.interactive === false));
    assert.ok(!f.calls.some((c) => c.url?.includes("/token")));
  });
  test(`${id}: revoked access makes readiness false, even with prior connection and website cookies`, async () => {
    const f = setup({ id, initial: true, revoked: true });
    const status = await f.auth.status(id);
    assert.equal(status.connected, true);
    assert.equal(status.authorized, false);
    assert.equal(status.ready, false);
    assert.equal(status.reason, "AUTH_REVOKED");
    assert.equal(f.popups.length, 0);
    if (id === "google")
      assert.ok(f.calls.some((c) => c.removed === "google-access"));
  });

for (const id of ["google", "dropbox", "onedrive"]) {
  test(`${id}: reconnect cancellation and changed identity keep the original grant`, async () => {
    for (const [options, code] of [
      [{cancelled: true}, "AUTH_CANCELLED"],
      [{accountChanged: true}, "AUTH_ACCOUNT_CHANGED"],
    ]) {
      const f = setup({id, initial: true, ...options});
      const persisted = structuredClone(f.store);
      await assert.rejects(f.auth.reconnect(id), {code});
      assert.deepEqual(f.store, persisted);
      assert.deepEqual(f.session, {});
    }
  });
}

test("Google's unsupported, setup, network and unknown browser failures never read as cancellation", async () => {
  for (const [browserError, code] of [
    ["This function is not supported. Private details", "AUTH_BROWSER_UNSUPPORTED"],
    ["OAuth2 request failed: bad client id private", "OAUTH_CONFIG_REQUIRED"],
    ["Authorization page could not be loaded. private", "AUTH_NETWORK"],
    ["Unexpected private provider details", "AUTH_BROWSER_FAILED"],
  ]) {
    const f = setup({id: "google", browserError});
    await assert.rejects(f.auth.connect("google"), error => error.code === code && !error.message.includes("private"));
    assert.deepEqual(f.store, {});
  }
  const unsupported = setup({id: "google", initial: true});
  delete unsupported.chrome.identity.getAuthToken;
  assert.equal((await unsupported.auth.status("google")).phase, "browser-api-unsupported");
  await assert.rejects(unsupported.auth.connect("google"), {code: "AUTH_BROWSER_UNSUPPORTED"});
  assert.equal((await unsupported.auth.connect("onedrive")).ready, true);
});

test("Concurrent OAuth joins one provider flight and restart won't open a duplicate window", async () => {
  const f = setup({holdPopup: true});
  const first = f.auth.connect("dropbox");
  await f.waitForPopup;
  const same = f.auth.reconnect("dropbox");
  const restarted = f.restart();
  await assert.rejects(restarted.connect("dropbox"), {code: "AUTH_CONNECTING"});
  assert.equal((await f.auth.status("dropbox")).phase, "connecting");
  assert.equal((await f.auth.status("onedrive")).phase, "disconnected");
  assert.equal(f.popups.length, 1);
  assert.deepEqual(Object.keys(Object.values(f.session)[0]).sort(), ["id", "started"]);
  f.releasePopup();
  const both = await Promise.all([first, same]);
  assert(both.every(result => result.ready));
  assert.equal(f.statusEvents.length, 1);
  assert.deepEqual(f.session, {});
  assert.equal((await restarted.status("dropbox")).ready, true);
  assert.equal(f.popups.length, 1);
});

test("A hung Google token request releases callers without stacking requests or blocking Dropbox", async () => {
  const f = setup({id: "google", initial: true, hangGoogle: true, checkTimeoutMs: 35});
  const hung = f.auth.status("google");
  const dropbox = await f.auth.connect("dropbox");
  assert.equal(dropbox.ready, true);
  assert.equal((await hung).reason, "AUTH_CHECK_TIMEOUT");
  assert.equal((await f.auth.refresh("google")).reason, "AUTH_CHECK_TIMEOUT");
  assert.equal(f.native.length, 1);
  f.releaseToken();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal((await f.auth.refresh("google")).ready, true);
});

test("Passive Google status and Refresh never request a browser grant before recorded Sign In", async () => {
  const f = setup({id: "google"});
  const status = await f.auth.snapshot("google");
  assert.equal(status.phase, "disconnected");
  assert.equal((await f.auth.refresh("google")).ready, false);
  assert.deepEqual(f.native, []);
  assert.deepEqual(f.store, {});
});

test("Dropbox preserves legacy account binding, verifies today's root, and rejects a changed namespace", async () => {
  const f = setup({id: "dropbox", initial: true});
  assert.equal((await f.auth.status("dropbox")).ready, true);
  assert.deepEqual(f.store["redownRemoteBasicV1:auth:dropbox"].identity, ["account", "1001"]);
  assert.equal(f.calls.filter(c => c.url?.endsWith("/files/list_folder")).length, 1);
  const checked = f.calls.length;
  assert.equal((await f.auth.snapshot("dropbox")).ready, true);
  assert.equal(f.calls.length, checked);
  const moved = setup({id: "dropbox", initial: true, badNamespace: true});
  moved.store["redownRemoteBasicV1:auth:dropbox"].identity.push("1001");
  await assert.rejects(moved.auth.token("dropbox"), {code: "AUTH_ACCOUNT_CHANGED"});
  await assert.rejects(moved.auth.reconnect("dropbox"), {code: "AUTH_ACCOUNT_CHANGED"});
  assert.deepEqual(moved.store["redownRemoteBasicV1:auth:dropbox"].identity, ["account", "1001"]);
});

test('Dropbox History consent requests only the optional read scope and keeps the save grant on denial or account change',async()=>{
  const record='redownRemoteBasicV1:auth:dropbox';
  const expected=['account','1001'];
  const f=setup({initial:true,dropboxPreviewGranted:true});
  await f.auth.status('dropbox');
  assert.equal(f.popups.length,0);
  await f.auth.reconnect('dropbox',expected);
  const requested=new URL(f.popups[0].url).searchParams.get('scope').split(' ');
  assert.deepEqual(requested,[...AUTH_SCOPES.dropbox,DROPBOX_PREVIEW_SCOPE]);
  assert(f.store[record].scopes.includes(DROPBOX_PREVIEW_SCOPE));
  assert.deepEqual(f.store[record].identity,expected);
  for(const [options,code] of [
    [{},'PREVIEW_READ_SCOPE_MISSING'],
    [{cancelled:true},'AUTH_CANCELLED'],
    [{dropboxPreviewGranted:true,badNamespace:true},'AUTH_ACCOUNT_CHANGED']
  ]){
    const attempt=setup({initial:true,...options}),before=structuredClone(attempt.store);
    await assert.rejects(attempt.auth.reconnect('dropbox',expected),{code});
    assert.deepEqual(attempt.store,before);
  }
  const other=setup({initial:true});
  await assert.rejects(other.auth.reconnect('dropbox',['other','1001']),{code:'AUTH_ACCOUNT_CHANGED'});
  assert.equal(other.popups.length,0);
});

test("OneDrive refuses a changed root for both a save and interactive replacement", async () => {
  const f = setup({id: "onedrive", initial: true, badRoot: true});
  const persisted = structuredClone(f.store);
  await assert.rejects(f.auth.token("onedrive"), {code: "AUTH_ACCOUNT_CHANGED"});
  await assert.rejects(f.auth.reconnect("onedrive"), {code: "AUTH_ACCOUNT_CHANGED"});
  assert.deepEqual(f.store, persisted);
});

for (const id of ["dropbox", "onedrive"]) {
  test(`${id}: runtime restart and 24/48-hour expiry reuse offline authorization with rotated refresh persistence`, async () => {
    const f = setup({id, initial: true, distinctRotations: true});
    for (let day = 1; day <= 2; day++) {
      f.advance(24 * 60 * 60 * 1000);
      assert.equal((await f.restart().refresh(id)).ready, true);
      assert.equal(f.store["redownRemoteBasicV1:auth:" + id].refreshToken, "rotation-" + day);
    }
    const exchanges = f.calls.filter(c => c.url?.includes("/token"));
    assert.equal(exchanges.length, 2);
    assert.equal(exchanges[1].options.body.get("refresh_token"), "rotation-1");
    assert.equal(f.popups.length, 0);
  });
  test(`${id}: cancelled reconnect doesn't discard credentials that refresh concurrently`, async () => {
    const f = setup({id, initial: true, expired: true, holdFirstToken: true, cancelled: true});
    const checked = f.auth.token(id);
    await f.waitForToken;
    await assert.rejects(f.auth.reconnect(id), {code: "AUTH_CANCELLED"});
    f.releaseToken();
    assert.equal(await checked, "new-access");
    assert.equal(f.store["redownRemoteBasicV1:auth:" + id].refreshToken, "rotated-refresh");
  });
  test(`${id}: rotation survives a failed post-exchange identity probe without claiming ready`, async () => {
    const f = setup({id, initial: true, expired: true, failProbeAfterExchange: true, distinctRotations: true});
    const failed = await f.auth.refresh(id);
    assert.equal(failed.phase, "network-temporary");
    assert.equal(failed.authorized, false);
    assert.doesNotMatch(failed.message, /private/);
    assert.equal(f.store["redownRemoteBasicV1:auth:" + id].refreshToken, "rotation-1");
    f.advance(24 * 60 * 60 * 1000);
    assert.equal((await f.restart().refresh(id)).ready, true);
    assert.equal(f.calls.filter(c => c.url?.includes("/token"))[1].options.body.get("refresh_token"), "rotation-1");
  });
}
  test(`${id}: missing scopes require targeted approval instead of assuming ready`, async () => {
    const f = setup({ id, initial: true, missingScope: true });
    const status = await f.auth.status(id);
    assert.equal(status.ready, false);
    assert.equal(status.authorized, false);
    assert.equal(status.reason, "AUTH_SCOPE_REQUIRED");
    assert.match(status.nextAction, /Reconnect\/Approve/);
    assert.equal(f.popups.length, 0);
  });
  test(`${id}: cancelled sign-in preserves safe reason and no refresh credential`, async () => {
    const f = setup({ id, cancelled: true });
    await assert.rejects(f.auth.connect(id), { code: "AUTH_CANCELLED" });
    assert.equal(f.store["redownRemoteBasicV1:auth:" + id], undefined);
  });
  test(`${id}: account switch detected instead of silently changing destination`, async () => {
    const f = setup({ id, initial: true, accountChanged: true });
    const status = await f.auth.status(id);
    assert.equal(status.ready, false);
    assert.equal(status.reason, "AUTH_ACCOUNT_CHANGED");
  });
}
for (const id of ["dropbox", "onedrive"]) {
  test(`${id}: PKCE uses independent client, exact redirect/state and stores verified rotated token`, async () => {
    const f = setup({ id });
    assert.equal((await f.auth.connect(id)).ready, true);
    const u = new URL(f.popups[0].url);
    assert.equal(
      u.searchParams.get("client_id"),
      id === "dropbox" ? "own-key" : "own-client",
    );
    assert.equal(u.searchParams.get("code_challenge_method"), "S256");
    assert.equal(u.searchParams.get("code_challenge").length, 43);
    const exchange = f.calls.find((c) => c.url.includes("/token"));
    assert.equal(exchange.options.body.get("code_verifier").length, 43);
    assert.equal(exchange.options.body.get("client_secret"), null);
    assert.equal(f.store["redownRemoteBasicV1:auth:" + id].refreshToken, "rotated-refresh");
    assert.ok(f.levels.every((v) => v.accessLevel === "TRUSTED_CONTEXTS"));
  });
  test(`${id}: expired and missing-expiry access tokens silently refresh without forcing OAuth`, async () => {
    for (const options of [{ expired: true }, { noExpiry: true }]) {
      const f = setup({ id, initial: true, ...options });
      assert.equal(await f.auth.token(id), "new-access");
      assert.equal(f.popups.length, 0);
      assert.equal(f.store["redownRemoteBasicV1:auth:" + id].refreshToken, "rotated-refresh");
      assert.equal(f.calls.filter((c) => c.url.includes("/token")).length, 1);
    }
  });
  test(`${id}: wrong callback state rejected before token exchange`, async () => {
    const f = setup({ id, badState: true });
    await assert.rejects(f.auth.connect(id), { code: "AUTH_CALLBACK_INVALID" });
    assert.equal(f.calls.length, 0);
  });
  test(`${id}: provider-denied consent has safe actionable error`, async () => {
    const f = setup({ id, denied: true });
    await assert.rejects(f.auth.connect(id), { code: "AUTH_CANCELLED" });
    assert.equal(f.calls.length, 0);
  });
  test(`${id}: missing token scope cannot authenticate new client, refresh may retain verified prior scopes`, async () => {
    const f = setup({ id, noScopeResponse: true });
    await assert.rejects(f.auth.connect(id), { code: "AUTH_SCOPE_REQUIRED" });
    const old = setup({
      id,
      initial: true,
      expired: true,
      noScopeResponse: true,
    });
    assert.equal((await old.auth.refresh(id)).ready, true);
  });
  test(`${id}: concurrent refresh callers share one token exchange`, async () => {
    const f = setup({ id, initial: true, expired: true });
    const tokens = await Promise.all([
      f.auth.token(id),
      f.auth.token(id),
      f.auth.token(id),
    ]);
    assert.deepEqual(tokens, ["new-access", "new-access", "new-access"]);
    assert.equal(f.calls.filter((c) => c.url.includes("/token")).length, 1);
  });
}
test("unknown provider is rejected before touching OAuth", async () => {
  const f = setup();
  await assert.rejects(f.auth.connect("r2"), { code: "PROVIDER_INVALID" });
});
test("Google reconnect preserves valid Chrome consent and only retries a real 401 noninteractively", async () => {
  const f = setup({ id: "google", initial: true });
  assert.equal((await f.auth.reconnect("google")).ready, true);
  assert.equal(f.calls.filter(c => c.removed).length, 0);
  assert.deepEqual(f.native.map(v => v.interactive), [true]);
  const expired = setup({id: "google", initial: true, staleGoogle: true});
  assert.equal((await expired.auth.reconnect("google")).ready, true);
  assert.equal(expired.calls.filter(c => c.removed).length, 1);
  assert.deepEqual(expired.native.map(v => v.interactive), [true, false]);
});

for (const id of ["dropbox", "onedrive"])
  test(`${id}: stale in-flight refresh cannot overwrite a newer explicit connection`, async () => {
    const f = setup({ id, initial: true, expired: true, holdFirstToken: true, distinctRotations: true });
    const old = f.auth.token(id);
    const rejection = assert.rejects(old, { code: "AUTH_CHANGED" });
    await f.waitForToken;
    // Start the newer connection, let it reach the token exchange, then release
    // the stale exchange. Its old generation must be rejected before persisting.
    const current = f.auth.connect(id);
    await f.waitForSecondToken;
    f.releaseToken();
    await rejection;
    assert.equal((await current).ready, true);
    assert.equal(f.store["redownRemoteBasicV1:auth:" + id].refreshToken, "rotation-2");
  });

test("provider logout fences the old grant, removes credentials and survives restart", async () => {
  for (const id of ["google", "onedrive", "dropbox"]) {
    const f = setup({id});
    assert.equal((await f.auth.connect(id)).ready, true);
    const grant = await f.auth.authorization(id);
    await f.auth.logout(id);
    assert.equal(grant.isCurrent(), false);
    const record = f.store["redownRemoteBasicV1:auth:" + id];
    assert.equal(record.signedOut, true);
    assert.equal(record.connected, false);
    assert.equal(record.accessToken, undefined);
    assert.equal(record.refreshToken, undefined);
    const restarted = f.restart();
    assert.equal((await restarted.snapshot(id)).phase, "disconnected");
    await assert.rejects(restarted.authorization(id), {code:"AUTH_SIGNED_OUT"});
    f.advance(1000);
    assert.equal((await restarted.connect(id)).ready, true);
    assert.equal(f.store["redownRemoteBasicV1:auth:" + id].screenshotConnectedAt,record.screenshotConnectedAt);
  }
});

test('explicit Basic retry closes only the exact PKCE popup and a burst opens one replacement', async () => {
  const f = setup({holdPopup: true});
  const first = f.auth.connect('dropbox');
  const retired = assert.rejects(first, {code:'AUTH_CONNECTING'});
  await f.waitForPopup;
  const closed = [];
  f.chrome.windows = {
    getAll: async () => [
      {id:1,type:'normal',tabs:[{url:f.popups[0].url}]},
      {id:2,type:'popup',tabs:[{url:f.popups[0].url+'#unrelated'}]},
      {id:3,type:'popup',tabs:[{url:f.popups[0].url}]},
    ],
    remove: async id => { closed.push(id); f.releasePopup(); },
  };
  const results = await Promise.all(Array.from({length:4},()=>f.auth.reconnect('dropbox',undefined,{restart:true})));
  await retired;
  assert(results.every(result=>result.ready));
  assert.deepEqual(closed,[3]);
  assert.equal(f.popups.length,2);
  assert.equal(f.calls.filter(call=>call.url?.includes('/oauth2/token')).length,1);
  assert.deepEqual(f.session,{});
});

for(const id of ['dropbox','onedrive','google']){
  test(id+' logout retires pending authorization and prevents callback resurrection', async () => {
    const f=setup({id,initial:true,holdPopup:id!=='google',hangGoogle:id==='google'});
    const login=f.auth.reconnect(id,undefined,{restart:true});
    const rejected=assert.rejects(login,{code:'AUTH_SIGNED_OUT'});
    if(id==='google')while(!f.native.length)await new Promise(resolve=>setImmediate(resolve));
    else await f.waitForPopup;
    const result=await f.auth.logout(id);
    assert.equal(result.ready,false);
    await rejected;
    f.releasePopup();f.releaseToken();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal((await f.restart().refresh(id)).reason,'AUTH_SIGNED_OUT');
    assert.equal(f.store['redownRemoteBasicV1:auth:'+id].refreshToken,undefined);
    assert.equal(f.statusEvents.some(event=>event.ready),false);
    assert.equal((await f.auth.connect(id,undefined,{restart:true})).ready,true);
  });
}

test('Google Drive cancels and reconnects five times without a persistent or cross-provider lock', async () => {
  const f = setup({id:'google',googleRetryWaitMs:5});
  let calls = 0;
  f.chrome.identity.getAuthToken = async ({interactive,scopes}) => {
    if (interactive && ++calls % 2) throw Error('The user did not approve access.');
    return {token:'fixture-drive-token',grantedScopes:scopes};
  };
  f.session['redownRemoteBasicV1:pendingOAuth:google'] = {id:'orphaned',started:NOW};
  for (let cycle = 0; cycle < 5; cycle++) {
    const auth = cycle === 2 ? f.restart() : f.auth;
    await assert.rejects(auth.connect('google',undefined,{restart:true}), {code:'AUTH_CANCELLED'});
    assert.notEqual((await auth.refresh('google')).phase,'connecting');
    assert.equal((await auth.connect('google',undefined,{restart:true})).ready,true);
    assert.equal(await auth.token('google'),'fixture-drive-token');
  }
  assert.equal(calls,10);
  assert.equal((await f.auth.connect('onedrive')).ready,true);
});

test('Google Drive retires repeat-click waiters, releases timeout and fences late native replies', async () => {
  const f = setup({id:'google',googleLoginTimeoutMs:55,googleRetryWaitMs:4});
  const callbacks = [];
  f.chrome.identity.getAuthToken = ({interactive}) => {
    if (!interactive) throw Error('OAuth2 request failed: Consent interaction is already running.');
    const call = Promise.withResolvers();
    callbacks.push(call);
    return call.promise;
  };
  const waitCalls = async count => {
    while (callbacks.length < count) await new Promise(resolve => setImmediate(resolve));
  };
  const click = () => f.auth.connect('google',undefined,{restart:true});
  const retired = assert.rejects(click(), {code:'AUTH_CONNECTING'});
  await waitCalls(1);
  assert.equal((await f.auth.refresh('google')).phase,'connecting');
  await assert.rejects(click(), {code:'AUTH_GOOGLE_BROWSER_PENDING'});
  await retired;
  assert.equal(callbacks.length,1);
  assert.equal((await f.auth.refresh('google')).reason,'AUTH_GOOGLE_BROWSER_PENDING');
  callbacks[0].reject(Error('The user did not approve access.'));
  await new Promise(resolve => setImmediate(resolve));
  const timeout = assert.rejects(click(), {code:'AUTH_WINDOW_TIMEOUT'});
  await waitCalls(2);
  await timeout;
  assert.equal(f.store['redownRemoteBasicV1:auth:google'],undefined);
  f.advance(100);
  assert.notEqual((await f.auth.refresh('google')).phase,'connecting');
  const reconnected = click();
  await waitCalls(3);
  callbacks[1].resolve({token:'retired',grantedScopes:AUTH_SCOPES.google});
  callbacks[2].resolve({token:'current',grantedScopes:AUTH_SCOPES.google});
  assert.equal((await reconnected).ready,true);
  assert.deepEqual(f.calls.filter(call=>call.options?.headers?.Authorization).map(call=>call.options.headers.Authorization),['Bearer current']);
});


test('explicit Cancel fences a late Google browser response without signing out a saved account',async()=>{
  const f=setup({id:'google',initial:true});
  const started=Promise.withResolvers(),late=Promise.withResolvers();
  f.chrome.identity.getAuthToken=()=>{started.resolve();return late.promise;};
  const login=assert.rejects(f.auth.connect('google',undefined,{restart:true}),{code:'AUTH_CANCELLED'});
  await started.promise;
  const previous=structuredClone(f.store['redownRemoteBasicV1:auth:google']);
  assert.deepEqual(f.auth.cancelConnect('google'),{state:'cancelled',browserMayRemain:true});
  await login;
  late.resolve({token:'retired',grantedScopes:AUTH_SCOPES.google});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(f.store['redownRemoteBasicV1:auth:google'],previous);
  assert(!f.calls.some(call=>call.options?.headers?.Authorization==='Bearer retired'));
});

test('trusted screenshot reconnect rejects a changed Basic identity before opening OAuth',async()=>{
  const f=setup({id:'dropbox',initial:true});
  await assert.rejects(f.auth.connect('dropbox',undefined,{restart:true,expectedIdentity:['different-account']}),{code:'AUTH_ACCOUNT_CHANGED'});
  assert.equal(f.popups.length,0);
});

test('Google folder preparation borrows the current login grant without consuming pending-save continuation', async () => {
  const f = setup({id:'google'});
  assert.equal((await f.auth.connect('google')).ready, true);
  const before = f.native.length;
  const folder = await f.auth.authorizationAfterConnect('google',{consume:false});
  assert.equal(folder.accessToken,'google-access');
  assert.deepEqual(folder.identity,['account']);
  assert.equal(folder.isCurrent(),true);
  assert.equal(f.native.length,before);
  const continuation = await f.auth.authorizationAfterConnect('google');
  assert.equal(continuation.accessToken,folder.accessToken);
  assert.equal(f.native.length,before);
  await f.auth.authorizationAfterConnect('google');
  assert.equal(f.native.length,before,'consuming the one-shot shortcut must not discard the verified connection grant');
  await f.auth.logout('google');
  assert.equal(folder.isCurrent(),false);
  assert.equal(continuation.isCurrent(),false);
});

test('Google folder preparation cannot borrow an expired login grant', async () => {
  const f=setup({id:'google'});
  assert.equal((await f.auth.connect('google')).ready,true);
  const before=f.native.length;
  f.advance(5001);
  const grant=await f.auth.authorizationAfterConnect('google',{consume:false});
  assert.equal(grant.isCurrent(),true);
  assert.equal(f.native.length,before,'expired shortcut still uses the provider-verified connection grant');
});

test('Google screenshot borrows only the existing recent login grant and probes Drive without reminting',async()=>{
  const f=setup({id:'google'});
  await f.auth.connect('google');
  const before=f.native.length;
  const probesBefore=f.calls.filter(c=>c.url?.includes('/drive/v3/about')).length;
  const original=f.chrome.identity.getAuthToken;
  f.chrome.identity.getAuthToken=async options=>{
    if(!options.interactive)throw Error('User interaction required.');
    return original(options);
  };
  const grant=await f.auth.screenshotAuthorization('google');
  assert.equal(grant.accessToken,'google-access');
  assert.equal(grant.isCurrent(),true);
  assert.equal(f.native.length,before);
  assert.equal(f.calls.filter(c=>c.url?.includes('/drive/v3/about')).length,probesBefore+1);
  const continuation=await f.auth.authorizationAfterConnect('google');
  assert.equal(continuation.accessToken,grant.accessToken);
  await f.auth.logout('google');
  assert.equal(grant.isCurrent(),false);
  await assert.rejects(f.auth.screenshotAuthorization('google'),{code:'AUTH_SIGNED_OUT'});
});
test('Google screenshot after five minutes continues using the verified connection grant',async()=>{
  const f=setup({id:'google'});
  await f.auth.connect('google');
  f.advance(300001);
  f.chrome.identity.getAuthToken=async()=>{throw Error('User interaction required.');};
  assert.ok(await f.auth.screenshotAuthorization('google'));
});
test('Google screenshot cannot use a recent grant to bypass saved account identity',async()=>{
  const f=setup({id:'google'});
  await f.auth.connect('google');
  f.store['redownRemoteBasicV1:auth:google'].identity=['different-account'];
  await assert.rejects(f.auth.screenshotAuthorization('google'),{code:'AUTH_ACCOUNT_CHANGED'});
});

test('late passive Google failure cannot quarantine a freshly reconnected identity',async()=>{
  for(const missing of [true,false]){
    const f=setup({id:'google'});
    await f.auth.connect('google');
    f.auth=f.restart(); // A new worker has no in-memory grant.
    f.advance(300001);
    const opened=Promise.withResolvers(), held=Promise.withResolvers();
    const native=f.chrome.identity.getAuthToken;
    f.chrome.identity.getAuthToken=async options=>{
      if(options.interactive)return native(options);
      opened.resolve();
      await held.promise;
      return missing?{}:{token:'old-passive-token',grantedScopes:AUTH_SCOPES.google};
    };
    const passive=f.auth.screenshotAuthorization('google');
    const status=f.auth.status('google');
    await opened.promise;
    await f.auth.logout('google');
    const fresh=await f.auth.connect('google');
    held.resolve();
    await assert.rejects(passive,{code:missing?'AUTH_REQUIRED':'AUTH_CHANGED'});
    assert.equal(fresh.ready,true);
    assert.equal((await status).ready,true);
    assert.equal((await f.auth.storedConnection('google')).connected,true);
  }
});

test('Google screenshot silently recovers a temporary missing Chrome grant and verifies original account',async()=>{
  const f=setup({id:'google',initial:true});
  const original=f.chrome.identity.getAuthToken;
  let lookups=0;
  f.chrome.identity.getAuthToken=async options=>{
    assert.equal(options.interactive,false);
    if(++lookups===1)throw Error('User interaction required.');
    return original(options);
  };
  const grant=await f.auth.screenshotAuthorization('google');
  assert.equal(lookups,2);
  assert.deepEqual(grant.identity,['account']);
  assert.equal(grant.isCurrent(),true);
  assert.ok(f.calls.some(c=>c.url?.includes('/drive/v3/about')));
  assert.equal(f.popups.length,0);
});
test('Google screenshot permanent denial publishes reconnect-needed then later verified recovery',async()=>{
  const f=setup({id:'google',initial:true});
  const original=f.chrome.identity.getAuthToken;
  let lookups=0;
  f.chrome.identity.getAuthToken=async options=>{
    assert.equal(options.interactive,false);lookups++;
    throw Error('User interaction required.');
  };
  await assert.rejects(f.auth.screenshotAuthorization('google'),{code:'AUTH_REQUIRED'});
  assert.equal(lookups,4);
  assert.equal(f.statusEvents.at(-1).ready,false);
  assert.equal(f.statusEvents.at(-1).reason,'AUTH_REQUIRED');
  assert.equal(f.statusEvents.at(-1).phase,'reconnect-needed');
  assert.equal((await f.auth.snapshot('google')).ready,false);
  assert.equal(f.store['redownRemoteBasicV1:auth:google'].connected,true);
  f.chrome.identity.getAuthToken=original;
  await f.auth.screenshotAuthorization('google');
  assert.equal(f.statusEvents.at(-1).ready,true);
  assert.equal((await f.auth.snapshot('google')).ready,true);
  assert.equal(f.popups.length,0);
});
test('Google passive missing scopes or changed identity never become retryable consent gaps',async()=>{
  for(const options of [{missingScope:true},{accountChanged:true}]){
    const f=setup({id:'google',initial:true,...options});
    // Keep the persisted scope valid so the scope test reaches the browser.
    f.store['redownRemoteBasicV1:auth:google'].scopes=AUTH_SCOPES.google;
    await assert.rejects(f.auth.screenshotAuthorization('google'),{code:options.missingScope?'AUTH_SCOPE_REQUIRED':'AUTH_ACCOUNT_CHANGED'});
    assert.equal(f.native.length,1);
    assert.equal(f.statusEvents.at(-1).ready,false);
  }
});

test('Google connection grant survives repeated verified saves beyond five minutes',async()=>{
 const f=setup({id:'google'});
 await f.auth.connect('google');
 const before=f.native.length;
 const probes=f.calls.filter(c=>c.url?.includes('/drive/v3/about')).length;
 f.chrome.identity.getAuthToken=async options=>{assert.equal(options.interactive,false);throw Error('User interaction required.');};
 f.advance(6000);
 for(const delay of [0,54000,239999]){
  f.advance(delay);
  const grant=await f.auth.screenshotAuthorization('google');
  assert.deepEqual(grant.identity,['account']);
  assert.equal(grant.isCurrent(),true);
 }
 assert.equal(f.native.length,before);
 assert.equal(f.calls.filter(c=>c.url?.includes('/drive/v3/about')).length,probes+3);
 f.advance(3600001);
 assert.ok(await f.auth.screenshotAuthorization('google'));
});
test('connection grant is not persisted across a new auth owner',async()=>{
 const f=setup({id:'google'});
 await f.auth.connect('google');
 f.advance(6000);
 f.chrome.identity.getAuthToken=async()=>{throw Error('User interaction required.');};
 assert.ok(await f.auth.screenshotAuthorization('google'));
 await assert.rejects(f.restart().screenshotAuthorization('google'),{code:'AUTH_REQUIRED'});
 assert.equal(f.store['redownRemoteBasicV1:auth:google'].accessToken,undefined);
});

test('Google screenshot upload rejection invalidates the current grant without replaying a write',async()=>{
 const f=setup({id:'google'});
 await f.auth.connect('google');
 const grant=await f.auth.screenshotAuthorization('google');
 await f.auth.rejectGoogleGrant(grant,{httpStatus:401});
 assert.equal(grant.isCurrent(),false);
 f.chrome.identity.getAuthToken=async()=>{throw Error('User interaction required.');};
 await assert.rejects(f.auth.screenshotAuthorization('google'),{code:'AUTH_REQUIRED'});
});
