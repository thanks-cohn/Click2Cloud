import test from "node:test";
import assert from "node:assert/strict";
import {
  createAdapters,
  sha256,
  dropboxHash,
  microsoftUploadURL,
} from "../src/basic/providers/index.js";
const value = {
  bytes: new Uint8Array([1, 2, 3, 4]),
  filename: "image.png",
  mime: "image/png",
  token: "secret-token",
  attemptId: "attempt",
};
const json = (data, status = 200, headers) =>
  new Response(JSON.stringify(data), { status, headers });
function fixture(
  provider,
  {
    bytes = value.bytes,
    filename = value.filename,
    mutate = (x) => x,
    interrupt = "",
    checksum = true,
    readback = bytes,
    afterSend,
  } = {},
) {
  const calls = [];
  const request = async (url, options) => {
    calls.push({ url, ...options });
    if (interrupt && url.includes(interrupt)) throw Error("raw private body");
    const override=await afterSend?.(url,options);
    if(override)return override;
    if (provider === "google") {
      if (url.includes("uploadType"))
        return new Response("", {
          headers: {
            location:
              "https://www.googleapis.com/upload/drive/v3/files?upload_id=opaque",
          },
        });
      if (options.method === "PUT") return json({ id: "google-id" });
      if (url.includes("alt=media")) return new Response(readback);
      const object=mutate({
          id: "google-id",
          name: filename,
          size: String(bytes.length),
          trashed: false,
          ...(checksum ? { sha256Checksum: await sha256(bytes) } : {}),
      });
      return json(url.includes("/files?q=")?{files:[object]}:object);
    }
    if (provider === "dropbox") {
      if (url.endsWith("/start")) return json({ session_id: "session" });
      if (url.endsWith("/append_v2")) return new Response("");
      const object = {
        ".tag": "file",
        id: "id:dropbox-id",
        rev: "revision",
        name: filename,
        size: bytes.length,
        content_hash: await dropboxHash(bytes),
      };
      return json(url.endsWith("/finish") ? object : mutate(object));
    }
    if (url.includes("root?")) return json({ id: "root" });
    if (url.endsWith("createUploadSession"))
      return json({
        uploadUrl: "https://tenant.sharepoint.com/upload?opaque=session",
      });
    if (options.method === "PUT") {
      const range = options.headers["Content-Range"];
      const end = Number(range.split("-")[1].split("/")[0]);
      return end + 1 === bytes.length
        ? json({ id: "onedrive-id", name: filename }, 201)
        : json({ nextExpectedRanges: [`${end + 1}-`] }, 202);
    }
    if (url.endsWith("/content")) return new Response(readback);
    return json(
      mutate({
        id: "onedrive-id",
        name: filename,
        size: bytes.length,
        parentReference: { id: "root" },
        file: { hashes: checksum ? { sha256Hash: await sha256(bytes) } : {} },
      }),
    );
  };
  return {
    calls,
    fetch: request,
    adapters: createAdapters({ fetch: request }),
  };
}
for (const provider of ["google", "dropbox", "onedrive"]) {
  test(`${provider}: real byte payload and independent metadata/hash proof precede confirmation`, async () => {
    const f = fixture(provider);
    const result = await f.adapters[provider].upload(value);
    assert.equal(result.confirmed, true);
    assert.equal(result.size, 4);
    assert.equal(result.name, "image.png");
    const writes = f.calls.filter(
      (c) => c.body instanceof Uint8Array && c.body.length,
    );
    assert.deepEqual([...writes.flatMap((c) => [...c.body])], [...value.bytes]);
    for (const call of f.calls) {
      assert.equal(call.credentials, "omit");
      assert.equal(call.referrerPolicy, "no-referrer");
      assert.ok(!String(JSON.stringify(call.body)).includes("sourceUrl"));
      assert.ok(!String(JSON.stringify(call.body)).includes("hostUrl"));
    }
  });
  test(`${provider}: missing/mismatched metadata is uncertain, never confirmed`, async () => {
    const f = fixture(provider, { mutate: (o) => ({ ...o, size: "invalid" }) });
    await assert.rejects(
      f.adapters[provider].upload(value),
      (e) => e.uncertain === true,
    );
  });
  test(`${provider}: final ambiguous commit is sent once and never automatically replayed`, async () => {
    const suffix =
      provider === "google"
        ? "?upload_id="
        : provider === "dropbox"
          ? "/finish"
          : "/upload?";
    const f = fixture(provider, { interrupt: suffix });
    await assert.rejects(
      f.adapters[provider].upload(value),
      (e) => e.uncertain === true && !e.message.includes("raw private"),
    );
    assert.equal(f.calls.filter((c) => c.url.includes(suffix)).length, 1);
  });
  test(`${provider}: rejects empty and oversized input before network`, async () => {
    const f = fixture(provider);
    for (const bytes of [
      new Uint8Array(),
      new Uint8Array(32 * 1024 * 1024 + 1),
    ])
      await assert.rejects(f.adapters[provider].upload({ ...value, bytes }), {
        code: "UPLOAD_INPUT_INVALID",
      });
    assert.equal(f.calls.length, 0);
  });
}
for (const provider of ["google", "onedrive"]) {
  test(`${provider}: absent server SHA256 falls back to exact streamed byte readback`, async () => {
    const f = fixture(provider, { checksum: false });
    const result = await f.adapters[provider].upload(value);
    assert.equal(result.confirmed, true);
    assert.equal(result.byteVerification, "content-readback");
    assert.equal(f.calls.at(-1).redirect, "follow");
  });
  test(`${provider}: wrong readback bytes remain uncertain`, async () => {
    const f = fixture(provider, {
      checksum: false,
      readback: new Uint8Array([1, 2, 9, 4]),
    });
    await assert.rejects(f.adapters[provider].upload(value), {
      code: "PROVIDER_BYTES_MISMATCH",
      uncertain: true,
    });
  });
  test(`${provider}: server checksum mismatch cannot be marked saved`, async () => {
    const f = fixture(provider, {
      mutate: (o) =>
        provider === "google"
          ? { ...o, sha256Checksum: "bad" }
          : { ...o, file: { hashes: { sha256Hash: "bad" } } },
    });
    await assert.rejects(
      f.adapters[provider].upload(value),
      (e) => e.uncertain === true && /MISMATCH/.test(e.code),
    );
  });
}
test("Dropbox content hash is SHA256 of concatenated 4MiB block SHA256 values", async () => {
  const bytes = new Uint8Array(4 * 1024 * 1024 + 1).fill(19);
  const joined = new Uint8Array(64);
  joined.set(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", bytes.subarray(0, -1)),
    ),
  );
  joined.set(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.subarray(-1))),
    32,
  );
  assert.equal(await dropboxHash(bytes), await sha256(joined));
});
test("Dropbox sessions append successful empty HTTP body then finish exact remaining bytes", async () => {
  const bytes = new Uint8Array(4 * 1024 * 1024 + 1).fill(7),
    f = fixture("dropbox", { bytes });
  assert.equal(
    (await f.adapters.dropbox.upload({ ...value, bytes })).size,
    bytes.length,
  );
  const append = f.calls.find((c) => c.url.endsWith("/append_v2")),
    finish = f.calls.find((c) => c.url.endsWith("/finish"));
  assert.equal(append.body.length, 4 * 1024 * 1024);
  assert.equal(finish.body.length, 1);
  assert.equal(
    JSON.parse(finish.headers["Dropbox-API-Arg"]).cursor.offset,
    append.body.length,
  );
});
test("OneDrive uses exact known total, aligned nonfinal ranges and no Authorization on opaque upload URL", async () => {
  const bytes = new Uint8Array(16 * 320 * 1024 + 3),
    f = fixture("onedrive", { bytes });
  assert.equal(
    (await f.adapters.onedrive.upload({ ...value, bytes })).confirmed,
    true,
  );
  const chunks = f.calls.filter((c) => c.method === "PUT");
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].body.length % (320 * 1024), 0);
  for (const c of chunks) {
    assert.ok(!c.headers.Authorization);
    assert.ok(c.headers["Content-Range"].endsWith("/" + bytes.length));
  }
});
test("OneDrive refuses unexpected next byte range and never sends final fragment", async () => {
  let writes = 0;
  const adapters = createAdapters({
    fetch: async (url, options) => {
      if (url.includes("root?")) return json({ id: "root" });
      if (url.endsWith("createUploadSession"))
        return json({ uploadUrl: "https://tenant.sharepoint.com/upload" });
      writes++;
      return json({ nextExpectedRanges: ["0-"] }, 202);
    },
  });
  await assert.rejects(
    adapters.onedrive.upload({
      ...value,
      bytes: new Uint8Array(6 * 1024 * 1024),
    }),
    { code: "ONEDRIVE_RANGE_UNCERTAIN", uncertain: true },
  );
  assert.equal(writes, 1);
});
test("OneDrive session endpoint rejects HTTP, lookalike hosts, user info and unexpected ports", () => {
  for (const u of [
    "http://tenant.sharepoint.com/upload",
    "https://tenant.sharepoint.com.evil.test/upload",
    "https://user@tenant.sharepoint.com/upload",
    "https://tenant.sharepoint.com:444/upload",
    "file:///tmp/a",
  ])
    assert.throws(() => microsoftUploadURL(u), {
      code: "UPLOAD_ENDPOINT_INVALID",
    });
  assert.equal(
    microsoftUploadURL("https://tenant.1drv.com/upload"),
    "https://tenant.1drv.com/upload",
  );
});
test("Google refuses untrusted session endpoint without forwarding credentials", async () => {
  const calls = [];
  const a = createAdapters({
    fetch: async (url) => {
      calls.push(url);
      return new Response("", {
        headers: { location: "https://attacker.example/upload/drive/x" },
      });
    },
  });
  await assert.rejects(a.google.upload(value), {
    code: "UPLOAD_ENDPOINT_INVALID",
  });
  assert.equal(calls.length, 1);
});
test("metadata read retry is bounded to three while commit is never retried", async () => {
  let writes = 0,
    reads = 0;
  const a = createAdapters({
    fetch: async (url, options) => {
      if (url.includes("uploadType"))
        return new Response("", {
          headers: { location: "https://www.googleapis.com/upload/drive/x" },
        });
      if (options.method === "PUT") {
        writes++;
        return json({ id: "id" });
      }
      reads++;
      return json({}, 503);
    },
  });
  await assert.rejects(a.google.upload(value), (e) => e.uncertain === true);
  assert.equal(writes, 1);
  assert.equal(reads, 3);
});

// Full local pipeline from the native menu input through source acquisition,
// provider protocol and proof to the durable ledger. These are HTTP fixtures,
// deliberately distinct from authorized installed-Chrome/provider acceptance.
import "fake-indexeddb/auto";
import { openStore } from "../src/basic/lib/store.js";
import { acquireSource } from "../src/basic/lib/source.js";
import { createCoordinator } from "../src/basic/lib/coordinator.js";
import { basicSourceFromClick } from "../src/basic/host.mjs";
import { createBasicScreenshotTransport } from "../src/basic/lib/screenshot.js";
for (const provider of ["google", "dropbox", "onedrive"]) {
  test(`${provider}: native-click source bytes traverse real adapter proof, History and exactly-once ledger`, async () => {
    const f = fixture(provider),
      store = await openStore(
        indexedDB,
        "provider-integration-" + crypto.randomUUID(),
      );
    const sourceCalls = [];
    const input = {
      ...basicSourceFromClick(
        provider,
        {
          linkUrl: "https://files.example/image.png?token=private",
          pageUrl: "https://page.example/article",
        },
        {},
      ),
      requestId: provider + "-native-real-pipeline",
    };
    const acquire = async (input) =>
      acquireSource(input, {
        fetch: async (url, options) => {
          sourceCalls.push({ url, options });
          return new Response(value.bytes, {
            headers: { "content-type": value.mime },
          });
        },
      });
    const adapters = createAdapters({
      fetch: async (url, options) => {
        const proof =
          url.includes("?fields=id,name") ||
          url.endsWith("/files/get_metadata") ||
          (url.includes("/me/drive/items/") &&
            !url.endsWith("createUploadSession"));
        if (proof)
          assert.equal(
            (await store.getAttempt(input.requestId)).state,
            "CONFIRMING",
          );
        return f.fetch(url, options);
      },
    });
    const c = createCoordinator({
      store,
      auth: {
        authorization: async () => ({accessToken: value.token, identity: ["fixture-account", "root"]}),
      },
      adapters,
      acquire,
    });
    try {
      const saved = await c.start(input);
      assert.equal(saved.state, "SAVED");
      assert.equal(saved.filename, "image.png");
      assert.equal(saved.bytes, 4);
      assert.equal(sourceCalls.length, 1);
      assert.equal(sourceCalls[0].url, input.sourceUrl);
      assert.equal((await store.counter()).count, 1);
      assert.equal(
        (await store.historyList()).items[0].objectId,
        saved.objectId,
      );
      const events = (await store.diagnosticsForAttempt(saved.id)).items.reverse();
      assert.deepEqual(events.map(e => e.stage), ["RECEIVED", "AUTH_CHECK", "SOURCE_CHECK", "UPLOADING", "CONFIRMING", "SAVED"]);
      assert(events.every(e => e.provider === provider && e.attemptId === saved.id));
      const [, , , sending, acknowledged, terminal] = events;
      assert.equal(sending.requestedDestination.accountId, "fixture-account");
      assert.equal(sending.requestedDestination.filename, "image.png");
      assert.equal(sending.bytes, value.bytes.length);
      assert(sending.authorizationMs >= 0);
      assert.equal(acknowledged.providerAcknowledged, true);
      assert.equal(acknowledged.byteVerification, undefined);
      assert.equal(terminal.providerConfirmed, true);
      assert.equal(terminal.byteVerification, "provider-checksum");
      assert(terminal.uploadMs >= 0 && terminal.verificationMs >= 0);
      assert.deepEqual(terminal.destination, saved.destination);
      assert(!JSON.stringify(events).includes(value.token));
      const before = f.calls.length;
      await c.start(input);
      assert.equal(f.calls.length, before);
      assert.equal((await store.counter()).count, 1);
      for (const call of f.calls) {
        assert.ok(!String(call.body).includes("files.example"));
        assert.ok(!String(call.body).includes("page.example"));
      }
    } finally {
      store.close();
    }
  });
  test(`${provider}: native-click provider proof mismatch remains uncertain and does not increment`, async () => {
    const f = fixture(provider, { mutate: (o) => ({ ...o, size: 9999 }) }),
      store = await openStore(
        indexedDB,
        "provider-mismatch-" + crypto.randomUUID(),
      );
    const c = createCoordinator({
      store,
      auth: {
        authorization: async () => ({accessToken: value.token, identity: ["fixture-account", "root"]}),
      },
      adapters: f.adapters,
      acquire: (input) =>
        acquireSource(input, {
          fetch: async () =>
            new Response(value.bytes, {
              headers: { "content-type": value.mime },
            }),
        }),
    });
    try {
      const result = await c.start({
        ...basicSourceFromClick(provider, {
          srcUrl: "https://files.example/image.png",
          pageUrl: "https://page.example/",
        }),
        requestId: provider + "-native-mismatch",
      });
      assert.equal(result.state, "UNCERTAIN");
      assert.equal((await store.counter()).count, 0);
      assert.equal((await store.historyList()).total, 1);
      const [event] = (await store.diagnosticsForAttempt(result.id)).items;
      assert.equal(event.stage, "UNCERTAIN");
      assert.equal(event.outcome, "Uncertain");
      assert.equal(event.failedStage, "CONFIRMING");
      assert.equal(event.providerAcknowledged, true);
      assert.equal(event.providerConfirmed, undefined);
      assert.equal(event.byteVerification, undefined);
      assert.equal(event.code, result.code);
      assert.equal(event.bytes, value.bytes.length);
    } finally {
      store.close();
    }
  });
  test(`${provider}: definitive precommit rejection is failed with no count or false success`, async () => {
    const store = await openStore(
      indexedDB,
      "provider-rejected-" + crypto.randomUUID(),
    );
    const adapters = createAdapters({ fetch: async () => json({}, 403) });
    const c = createCoordinator({
      store,
      auth: {
        authorization: async () => ({accessToken: value.token, identity: ["fixture-account", "root"]}),
      },
      adapters,
      acquire: (input) =>
        acquireSource(input, {
          fetch: async () =>
            new Response(value.bytes, {
              headers: { "content-type": value.mime },
            }),
        }),
    });
    try {
      const result = await c.start({
        ...basicSourceFromClick(provider, {
          srcUrl: "https://files.example/image.png",
        }),
        requestId: provider + "-native-denied",
      });
      assert.equal(result.state, "FAILED");
      assert.equal((await store.counter()).count, 0);
      const [event] = (await store.diagnosticsForAttempt(result.id)).items;
      assert.equal(event.outcome, "Failure");
      assert.equal(event.failedStage, "UPLOADING");
      assert.equal(event.code, result.code);
      assert.equal(event.requestedDestination.accountId, "fixture-account");
      assert.equal(event.destination, undefined);
      assert.equal(event.providerAcknowledged, undefined);
    } finally {
      store.close();
    }
  });
}

for (const provider of ["google", "dropbox", "onedrive"]) {
  test(`${provider}: trusted screenshot bytes use the ordinary upload and exact account authorization`, async () => {
    const captureId=crypto.randomUUID(), outputId=captureId+'-1', filename='Screenshot-'+outputId+'.png';
    const f = fixture(provider, {filename});
    let accountId = "fixture-account";
    const transport = createBasicScreenshotTransport({
      authorization: async () => ({identity:[accountId, "root"], accessToken:value.token, isCurrent:()=>true}),
    },f.adapters);
    const events = [];
    const input = {captureId,output:{target:{provider,accountId,rootId:"root"},outputId,key:filename},
      bytes:value.bytes,persist:async()=>{},trace:(...event)=>events.push(event)};
    const result = await transport.deliver(input);
    assert.equal(result.state,"confirmed");
    assert.equal(result.bytes,value.bytes.byteLength);
    assert.equal(result.verification,"provider-checksum");
    assert.equal(result.destination.accountId,accountId);
    assert.deepEqual(events.map(event=>event[0]),["AUTHORIZATION","BASIC_UPLOAD_SENT","PROVIDER_ACKNOWLEDGED","BYTE_VERIFICATION"]);
    assert.deepEqual(f.calls.flatMap(call=>call.body instanceof Uint8Array?[...call.body]:[]),[...value.bytes]);
    const calls = f.calls.length;
    const unrelated = await transport.deliver({...input,retry:true,prior:{state:"unknown"}});
    assert.equal(unrelated.state,"unknown");
    assert(f.calls.slice(calls).every(call=>call.method!=="PUT"));
    const reads=f.calls.length;
    accountId="other-account";
    const changed = await transport.deliver({...input,retry:true,prior:{safeRetry:true}});
    assert.equal(changed.code,"AUTH_ACCOUNT_CHANGED");
    assert.equal(f.calls.length,reads);
  });
}

for(const provider of ["google","dropbox","onedrive"]){
  test(`${provider}: interrupted screenshot receipts reconcile once without replay or a cached PNG`,async()=>{
    const captureId=crypto.randomUUID(),outputId=captureId+"-1",filename="Screenshot-"+outputId+".png";
    const root=provider==="google"?undefined:"root";
    const identity=["original-account",...(root?[root]:[])];
    const auth={authorization:async()=>({identity,accessToken:value.token,isCurrent:()=>true})};
    const commit=(url,options)=>options.method==="PUT"||url.endsWith("/finish");
    let persisted={},publicationCount=0,loseResponse=true,mutate=object=>object;
    const f=fixture(provider,{filename,mutate:object=>mutate(object),afterSend(url,options){
      if(!commit(url,options))return;
      assert.equal(persisted.commitStarted,true);
      assert.deepEqual([...options.body],[...value.bytes]);
      publicationCount++;
      if(loseResponse)throw Error("The isolated provider stored bytes and the final response was lost.");
    }});
    const base={captureId,output:{outputId,key:filename,target:{provider,accountId:identity[0],rootId:root}},
      bytes:value.bytes,byteLength:value.bytes.length,imageDigest:await sha256(value.bytes),trace:()=>{},
      async persist(fields){persisted={...persisted,...structuredClone(fields)};}};
    const first=await createBasicScreenshotTransport(auth,f.adapters).deliver(base);
    assert.equal(first.state,"unknown");
    assert.equal(first.safeRetry,false);
    assert.equal(publicationCount,1);
    const restarted=createBasicScreenshotTransport(auth,f.adapters);
    const check={...base,bytes:undefined,prior:structuredClone(persisted),retry:true,readOnly:true};
    mutate=object=>({...object,size:100});
    assert.equal((await restarted.deliver(check)).state,"unknown");
    mutate=object=>object;
    const recovered=await restarted.deliver(check);
    assert.equal(recovered.state,"confirmed");
    assert.equal(recovered.providerAcknowledged,null);
    assert.equal(recovered.checksum,base.imageDigest);
    assert.equal(publicationCount,1);

    // If acknowledgement was received but its durable checkpoint failed,
    // a restarted worker can still read by the original generation's name.
    loseResponse=false;
    persisted={};
    const interrupted=await restarted.deliver({...base,async persist(fields){
      if(fields.acknowledgement)throw Error("Interrupted receipt persistence");
      persisted={...persisted,...fields};
    }});
    assert.equal(interrupted.state,"unknown");
    assert.equal(persisted.commitStarted,true);
    assert.equal((await restarted.deliver({...check,prior:persisted})).state,"confirmed");
    assert.equal(publicationCount,2);

    // A rejected pre-write request is safe to retry to its original binding.
    let rejecting=true;
    const preflight=fixture(provider,{filename,afterSend(url,options){
      if(!rejecting||options.method!=="POST")return;
      return json({},403);
    }});
    const transport=createBasicScreenshotTransport(auth,preflight.adapters);
    const rejected=await transport.deliver(base);
    assert.equal(rejected.state,"failed");
    assert.equal(rejected.safeRetry,true);
    rejecting=false;
    const repeated=await transport.deliver({...base,retry:true,prior:rejected});
    assert.equal(repeated.state,"confirmed");
    assert.equal(preflight.calls.filter(call=>commit(call.url,call)).length,1);
  });
}

if (process.env.C2C_BASIC_DIAGNOSTICS_BENCHMARK === "1") {
  test("measure Basic diagnostic overhead with comparable provider operations", async t => {
    const records = [];
    const keys = ["google", "dropbox", "onedrive"];
    for (const enabled of [false, true, true, false]) {
      const store = await openStore(indexedDB, "diagnostics-benchmark-" + crypto.randomUUID());
      const fixtures = Object.fromEntries(keys.map(provider => [provider, fixture(provider)]));
      const adapters = Object.fromEntries(keys.map(provider => [provider, fixtures[provider].adapters[provider]]));
      const c = createCoordinator({store, adapters,
        auth: {authorization: async () => ({accessToken: value.token, identity: ["fixture-account", "root"]})},
        acquire: async () => value,
      });
      try {
        await store.updateSettings({diagnosticsEnabled: enabled});
        const transaction = IDBDatabase.prototype.transaction;
        let diagnosticTransactions = 0, attemptTransactions = 0, eventWrites = 0;
        const add = IDBObjectStore.prototype.add;
        IDBDatabase.prototype.transaction = function (stores, mode, ...args) {
          if (mode === "readwrite") {
            if ([stores].flat().includes("events")) diagnosticTransactions++;
            if ([stores].flat().includes("attempts")) attemptTransactions++;
          }
          return transaction.call(this, stores, mode, ...args);
        };
        IDBObjectStore.prototype.add = function (...args) {
          if (this.name === "events") eventWrites++;
          return add.apply(this, args);
        };
        const durations = [];
        const started = performance.now();
        let operationsMs, events;
        try {
          for (let repeat = 0; repeat < 10; repeat++) {
            for (const provider of keys) {
              const before = performance.now();
              const receipt = await c.start({provider, sourceUrl: "https://files.example/image.png"});
              durations.push(performance.now() - before);
              assert.equal(receipt.state, "SAVED");
            }
          }
          operationsMs = performance.now() - started;
          const first = await store.diagnosticsList({pageSize: 100});
          events = [...first.items];
          for (let page = 2; page <= first.pages; page++)
            events.push(...(await store.diagnosticsList({page, pageSize: 100})).items);
        } finally {
          IDBObjectStore.prototype.add = add;
          IDBDatabase.prototype.transaction = transaction;
        }
        assert.equal((await store.counter()).count, 30);
        assert.equal(events.length, enabled ? 180 : 0);
        records.push({enabled, operations: durations.length, operationsMs,
          medianOperationMs: durations.sort((a, b) => a - b)[14], diagnosticTransactions, attemptTransactions,
          eventWrites, retainedJsonlBytes: Buffer.byteLength(events.map(event => JSON.stringify(event) + "\n").join("")),
          fixtureHttpCalls: Object.values(fixtures).reduce((count, item) => count + item.calls.length, 0)});
      } finally { store.close(); }
    }
    t.diagnostic(JSON.stringify(records));
  });
}

test('Dropbox HTTP 409 keeps exact upload stage and allowlisted tags, with no blind replay or private response text', async () => {
  const requestId='0123456789abcdef0123456789abcdef';
  for (const stage of ['start','append_v2','finish']) {
    const bytes = stage==='append_v2'?new Uint8Array(4*1024*1024+1):value.bytes;
    const f=fixture('dropbox',{bytes,afterSend:url=>url.endsWith('/'+stage)?
      json({error_summary:'private-filename.png',
        error:{'.tag':'lookup_failed',lookup_failed:{'.tag':'incorrect_offset',incorrect_offset:{correct_offset:713,secret:'private-token'}}}},
        409,{'x-dropbox-request-id':requestId}):null});
    await assert.rejects(f.adapters.dropbox.upload({...value,bytes}),error=>{
      assert.equal(error.code,'DROPBOX_UPLOAD_CONFLICT');
      assert.equal(error.httpStatus,409);
      assert.equal(error.uncertain,stage==='finish');
      assert.match(error.message,new RegExp('files/upload_session/'+stage));
      assert.match(error.message,/lookup_failed\/incorrect_offset/);
      assert.match(error.message,new RegExp(requestId));
      assert.doesNotMatch(error.message,/private|713/);
      return true;
    });
    assert.equal(f.calls.filter(call=>call.url.endsWith('/'+stage)).length,1);
    assert(f.calls.every(call=>call.referrerPolicy==='no-referrer'));
  }
  const opaque=fixture('dropbox',{afterSend:()=>json({error:{'.tag':'sentinel-secret'},summary:'x'.repeat(10000)},
    409,{'x-dropbox-request-id':'private-path'})});
  await assert.rejects(opaque.adapters.dropbox.upload(value),error=>error.message.includes('unclassified')&&
    !error.message.includes('private')&&!error.message.includes('sentinel'));
});
