import { PGlite } from '@electric-sql/pglite';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { service } from './service.mjs';
const ext = process.env.PACKAGE || '../redown-mini/dist/unpacked';
const { pair, b64, thumb, utf8, sha, hex } = await import(ext + '/premium-crypto.mjs');
const { seal, now, profile, leaf, authorized, checkout, audience } = await import(
  ext + '/premium-contract.mjs'
);
const { rpc, selectProfile } = await import(ext + '/premium.mjs');
const bytes = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const code = () => 'RDN-' + bytes();
const sql = (file) =>
  readFileSync((['schema', 'grants'].includes(file) ? '../campaign-2/' : '') + file + '.sql', 'utf8');
async function setup(mode) {
  const db = new PGlite(),
    live = mode === 'live';
  await db.exec(sql('schema'));
  await db.exec(sql('grants'));
  await db.exec(sql('overlap'));
  const q = async (s, a = []) => (await db.query(s, a)).rows;
  const root = await pair(),
    keys = await pair(),
    hook = 'whsec_' + bytes();
  const p = profile(mode, (live ? 'l' : 's').repeat(20), root.jwk);
  const account = 'acct_' + mode,
    product = 'prod_' + mode,
    price = 'price_' + mode;
  await q('insert into licensing.origin(issuer,mode,account,product) values($1,$2,$3,$4)', [
    p.issuer,
    mode,
    account,
    product,
  ]);
  async function rotate(seq) {
    const signer = await pair();
    const certificate = await seal(
      {
        kind: 'leaf',
        iss: p.issuer,
        env: mode,
        aud: audience,
        kid: mode + '-es256-v' + seq,
        seq,
        start: now() - 60,
        end: now() + 500000,
        jwk: signer.jwk,
      },
      root.privateKey,
    );
    return { certificate, key: signer.privateKey };
  }
  const conf = {
    p,
    account,
    product,
    price,
    amount: 100,
    enabled: true,
    hooks: [hook],
    keks: { v1: bytes() },
    version: 'v1',
    ...(await rotate(1)),
  };
  const id = 'cs_' + (live ? 'live' : 'test') + '_ABC',
    s = {
      id,
      mode: 'payment',
      livemode: live,
      currency: 'usd',
      status: 'open',
      payment_status: 'unpaid',
      amount_total: 100,
      url: 'https://checkout.stripe.com/' + (live ? 'c' : 'g') + '/pay/' + id + '#redirect',
      customer: 'cust',
      customer_details: { email: 'buyer@example.invalid' },
    };
  const event = { id: 'evt_One', type: 'checkout.session.completed', livemode: live, data: { object: s } };
  let sent = 0,
    fail = true,
    attempts = 0;
  const stripe = async (path, form, idem) => {
    if (path === 'account') return { id: account };
    if (path === 'balance') return { livemode: live };
    if (path === 'products/' + product) return { id: product, livemode: live, active: true };
    if (path === 'prices/' + price)
      return {
        id: price,
        livemode: live,
        active: true,
        product,
        currency: 'usd',
        unit_amount: 100,
        type: 'one_time',
        billing_scheme: 'per_unit',
      };
    if (form) {
      attempts++;
      assert.equal(form['line_items[0][price]'], price);
      assert.ok(idem.endsWith(form.client_reference_id));
      const [row] = await q('select * from licensing.mail');
      assert.ok(row.cipher && !row.cipher.includes('RDN-'));
      s.client_reference_id = form.client_reference_id;
      return s;
    }
    if (path === 'events/' + event.id) return event;
    if (path === 'checkout/sessions/' + id) return s;
    if (path.includes('/line_items'))
      return {
        has_more: false,
        data: [
          { price: { id: price, product, livemode: live }, quantity: 1, currency: 'usd', amount_total: 100 },
        ],
      };
    if (path.startsWith('payment_intents/'))
      return {
        id: 'pi_One',
        customer: 'cust',
        currency: 'usd',
        amount_received: 100,
        livemode: live,
        status: 'succeeded',
        latest_charge: {
          payment_intent: 'pi_One',
          amount: 100,
          currency: 'usd',
          livemode: live,
          paid: true,
          refunded: false,
          amount_refunded: 0,
          disputed: false,
        },
      };
    throw Error('unexpected');
  };
  const recovery = code();
  const app = service(conf, q, stripe, async (email, c, id) => {
    assert.equal(email, s.customer_details.email);
    assert.ok(id.startsWith('redown-' + mode));
    assert.ok(c === recovery);
    if (fail) {
      fail = false;
      throw Error('mail outage');
    }
    sent++;
  });
  let packet;
  const call = (k, action, c, offer) =>
    rpc(p, k, action, c, offer, async (url, params) => {
      assert.equal(url, p.issuer);
      packet = JSON.parse(params.body);
      const result = await app.call(packet);
      return Response.json(result);
    });
  async function admit(k) {
    await q('reset role');
    await q("insert into licensing.admission values($1,now()+interval '1 hour')", [await thumb(k.jwk)]);
    await q('set role redown_runtime');
  }
  async function begin() {
    await q('set role redown_runtime');
    await assert.rejects(call(keys, 'quote'), /DENIED/);
    await admit(keys);
    assert.equal((await app.health()).mode, mode);
    await call(keys, 'enroll');
    await assert.rejects(app.call(packet));
    const offer = await call(keys, 'quote');
    for (const prop of ['account', 'amount', 'product', 'price', 'enabled']) {
      const was = conf[prop];
      const other = service({ ...conf, [prop]: prop === 'enabled' ? false : 'bad' }, q, stripe);
      await assert.rejects(
        other.call(await seal({ ...packet.body, request: crypto.randomUUID() }, keys.privateKey)),
      );
      assert.equal(conf[prop], was);
    }
    await assert.rejects(call(keys, 'buy', recovery, { ...offer, amount: 999 }), /REQUOTE/);
    const result = await call(keys, 'buy', recovery, offer);
    assert.equal(checkout(result.url, mode), s.url);
    await call(keys, 'buy', recovery, offer);
    assert.equal(attempts, 1);
    Object.assign(s, { status: 'complete', payment_status: 'paid', payment_intent: 'pi_One' });
  }
  async function finish() {
    const raw = JSON.stringify(event),
      ts = now(),
      sig =
        't=' +
        ts +
        ',v1=' +
        createHmac('sha256', hook)
          .update(ts + '.' + raw)
          .digest('hex');
    await assert.rejects(app.webhook(utf8(raw + ' '), sig));
    if (!live) {
      const historical = { ...event, id: 'evt_History', data: { object: { id: 'cs_test_Legacy' } } };
      const payload = JSON.stringify(historical);
      const sign =
        't=' +
        ts +
        ',v1=' +
        createHmac('sha256', hook)
          .update(ts + '.' + payload)
          .digest('hex');
      const receiver = service(conf, q, async (path) =>
        path.startsWith('events/') ? historical : stripe(path),
      );
      await assert.rejects(receiver.webhook(utf8(payload), sign));
      await q('reset role');
      await q("insert into licensing.legacy_sessions values ('cs_test_Legacy')");
      await q('set role redown_runtime');
      await receiver.webhook(utf8(payload), sign);
      assert.equal((await q('select * from licensing.orders where license is not null')).length, 0);
    }
    const next = {
      ...conf,
      ...(await rotate(2)),
      price: 'price_New',
      amount: 699,
      hooks: ['whsec_' + bytes(), hook],
      keks: { ...conf.keks, v2: bytes() },
      version: 'v2',
    };
    const updated = service(next, q, stripe);
    const newer = await rpc(p, keys, 'enroll', null, null, async (url, params) =>
      Response.json(await updated.call(JSON.parse(params.body))),
    );
    assert.equal(newer.seq, 2);
    await assert.rejects(call(keys, 'enroll'));
    // Independent installation still trusting the previous valid signer
    const previous = { ...keys, seq: 1 };
    await updated.webhook(utf8(raw), sig);
    await updated.webhook(utf8(raw), sig);
    assert.equal((await q("select * from licensing.events where done and id='evt_One'")).length, 1);
    await assert.rejects(app.drain(), /mail outage/);
    await q('update licensing.mail set next_at=now()');
    await app.drain();
    await app.drain();
    assert.equal(sent, 1);
    const lease = await call(previous, 'claim', recovery);
    assert.ok(await authorized(p, JSON.parse(JSON.stringify(lease)), keys));
    await assert.rejects(authorized(p, lease, await pair()));
    await assert.rejects(authorized({ ...p, issuer: p.issuer + 'x' }, lease, keys));
    await assert.rejects(authorized({ ...p, root: (await pair()).jwk }, lease, keys));
    await assert.rejects(leaf(p, lease.certificate, 2));
    await assert.rejects(leaf(p, lease.certificate, 1, now() + 600000));
    for (let n = 2; n <= 4; n++) {
      const k = await pair();
      await admit(k);
      if (n === 4) await assert.rejects(call(k, 'claim', recovery), /SLOTS/);
      else assert.equal((await call(k, 'claim', recovery)).license, lease.license);
    }
    await q('reset role');
    await q("update licensing.mail set expires=now()-interval '1 second'");
    await app.drain();
    assert.equal((await q('select * from licensing.mail')).length, 0);
    return lease;
  }
  return {
    app,
    s,
    event,
    hook,
    attempts: () => attempts,
    db,
    q,
    p,
    call,
    keys,
    begin,
    finish,
    recovery,
    rotate,
    conf,
    stripe,
  };
}
test('packaged RPC, isolated profiles, signed checkout and fulfillment', async (t) => {
  const qa = await setup('sandbox'),
    prod = await setup('live');
  try {
    const registry = { live: prod.p, sandbox: qa.p };
    for (const qaMode of [true, false, true, false])
      assert.equal(selectProfile(qaMode, registry), qaMode ? qa.p : prod.p);
    assert.throws(() => selectProfile(false, { live: qa.p }));
    await qa.begin();
    await prod.begin();
    const a = await qa.finish();
    await qa.q("update licensing.admission set until_at=now()-interval '1 second'");
    await assert.rejects(qa.call(qa.keys, 'enroll'), /DENIED/);
    await qa.q('delete from licensing.admission');
    await assert.rejects(qa.call(qa.keys, 'enroll'), /DENIED/);
    const b = await prod.finish();
    await assert.rejects(authorized(prod.p, a, qa.keys));
    await assert.rejects(authorized(qa.p, b, prod.keys));
    const newApp = service({ ...prod.conf, ...(await prod.rotate(3)) }, prod.q, prod.stripe);
    const renewal = await rpc(prod.p, prod.keys, 'claim', prod.recovery, null, async (url, params) =>
      Response.json(await newApp.call(JSON.parse(params.body))),
    );
    await authorized(prod.p, renewal, prod.keys);
    assert.equal(renewal.activation, b.activation);
    assert.equal(renewal.license, b.license);
  } finally {
    await qa.db.close();
    await prod.db.close();
  }
});
test('additive upgrade, restricted grants and legacy rollback', async () => {
  const { db, q, p } = await setup('sandbox');
  try {
    await db.exec(`create schema licensing_dev;
create table licensing_dev.guest_lab_installations as select 1 attempt_id,'historical' key_thumbprint,'digest' recovery_hash;
create table licensing_dev.checkout_attempts as select 'paid' state,1 id,1 price_binding_id,'cs_test_legacy' stripe_session_id;
alter table licensing_dev.checkout_attempts alter column id type uuid using '00000000-0000-4000-a000-000000000001'::uuid;
alter table licensing_dev.guest_lab_installations alter column attempt_id type uuid using '00000000-0000-4000-a000-000000000001'::uuid;
create table licensing_dev.price_bindings as select 1 id,'price_old' stripe_price_id,699 amount_minor,'acct_sandbox' stripe_account_id,'prod_sandbox' stripe_product_id,false livemode,'usd' currency;
create table licensing_dev.purchases as select 1 id,id checkout_attempt_id,'active' state,'pi_old' stripe_payment_id from licensing_dev.checkout_attempts;
update licensing_dev.purchases set state='paid';
create table licensing_dev.licenses as select 1 purchase_id,gen_random_uuid() id,'active' state;
create table licensing_dev.activations as select id license_id,'historical' key_thumbprint,1 slot_number,gen_random_uuid() id,'active' state from licensing_dev.licenses;
create table licensing_dev.leases as select id activation_id from licensing_dev.activations;
create role legacy_reader; grant usage on schema licensing_dev to legacy_reader;grant select on all tables in schema licensing_dev to legacy_reader;`);
    await db.exec(sql('cutover').replace('commit;', 'rollback;'));
    assert.equal((await q('select * from licensing.orders')).length, 0);
    await db.exec(sql('cutover'));
    await assert.rejects(
      q('insert into licensing_dev.checkout_attempts select * from licensing_dev.checkout_attempts'),
    );
    await assert.rejects(q('insert into licensing_dev.activations select * from licensing_dev.activations'));
    assert.equal(
      (
        await q(
          "select * from licensing.orders o join licensing.slots s using(license) where o.recovery='digest' and o.payment='pi_old' and slot=1",
        )
      ).length,
      1,
    );
    await db.exec('set role legacy_reader');
    await assert.rejects(q('select * from licensing.mail'));
    assert.equal(
      (await q('select * from licensing_dev.leases join licensing_dev.activations on activation_id=id'))
        .length,
      1,
    );
  } finally {
    await db.close();
  }
});
test('packaged UI with isolated service, ephemeral QA root and simulated payment', async () => {
  const { chromium } = await import('playwright-core');
  const { resolve } = await import('node:path');
  const { mkdirSync } = await import('node:fs');
  const screens = process.env.SCREEN_DIR || 'screens';
  mkdirSync(screens, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium' });
  const fixture = await setup('sandbox');
  const { p, app, q, s, hook, event } = fixture;
  const failures = [];
  let recovery,
    opens = 0,
    offline = false;
  const base = 'https://packaged.invalid/';
  const manifest = JSON.parse(readFileSync(ext + '/manifest.json'));
  async function context() {
    const ctx = await browser.newContext({
      viewport: { width: 412, height: 900 },
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    ctx.setDefaultTimeout(6000);
    await ctx.route('**/*', async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.href === p.issuer) {
        const headers = {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'content-type',
        };
        if (req.method() === 'OPTIONS') return route.fulfill({ headers });
        if (offline) return route.abort();
        const packet = req.postDataJSON();
        if (packet.body.action === 'buy') recovery = packet.body.code;
        try {
          return await route.fulfill({ headers, json: await app.call(packet) });
        } catch (e) {
          return route.fulfill({ headers, status: 409, json: { code: e.message } });
        }
      }
      if (!url.href.startsWith(base)) return route.abort();
      const name = url.pathname.slice(1);
      if (name === 'premium-registry.mjs')
        return route.fulfill({
          contentType: 'text/javascript',
          body: 'export const live=null,sandbox=' + JSON.stringify(p),
        });
      if (!/^[\w./-]+$/.test(name) || name.includes('..')) return route.abort();
      return route.fulfill({
        path: resolve(ext, name),
        ...(name.endsWith('.mjs') ? { contentType: 'text/javascript' } : {}),
      });
    });
    await ctx.exposeFunction('track', () => {
      opens++;
    });
    await ctx.addInitScript((version) => {
      const listeners = [];
      const notify = (k) => listeners.forEach((f) => f({ [k]: {} }, 'local'));
      addEventListener('storage', (e) => notify(e.key));
      const disconnected = { state: 'disconnected' };
      window.chrome.storage = {
        local: {
          get: async (k) => ({ [k]: JSON.parse(localStorage.getItem(k)) }),
          set: async (o) =>
            Object.entries(o).forEach(([k, v]) => {
              localStorage.setItem(k, JSON.stringify(v));
              notify(k);
            }),
        },
        onChanged: { addListener: (f) => listeners.push(f) },
      };
      window.chrome.runtime = {
        onMessage: { addListener() {} },
        getURL: (path) => location.origin + '/' + path,
        getManifest: () => ({ version }),
        sendMessage: async (m) => ({
          ok: true,
          version: m.version,
          value: {
            version,
            operations: [],
            menuReady: true,
            google: disconnected,
            onedrive: disconnected,
            dropbox: disconnected,
            positions: [],
            screenshotPositions: [],
            config: { menu: { topology: [] }, screenshot: { providerDefaults: true } },
            assignments: [],
          },
        }),
      };
      window.chrome.tabs = {
        create: async ({ url }) =>
          url.startsWith('https://checkout.stripe.com/') ? window.track() : window.open(url),
      };
      window.chrome.windows = {
        getCurrent: async () => ({ id: 1 }),
        create: async ({ url }) => {
          window.open(url);
        },
      };
    }, manifest.version);
    ctx.on('page', (page) => {
      page.on('pageerror', (e) => {
        console.log(
          e.stack
            ?.split('\n')
            .slice(0, 2)
            .join(' ')
            .replace(/RDN-\S+/g, '[redacted]'),
        );
        failures.push(e.name);
      });
      page.on('dialog', (d) => {
        if (!d.message().includes('$1.00')) failures.push('quote');
        void d.accept();
      });
    });
    return ctx;
  }
  const shot = async (page, name) => {
    await page.evaluate(async () => {
      await Promise.all([...document.images].map((img) => img.decode()));
    });
    await page.screenshot({ path: screens + '/' + name + '.png', fullPage: true });
  };
  async function enroll(ctx, manual = true) {
    const page = await ctx.newPage();
    await page.goto(base + 'shelf.html');
    await page.locator('#t-settings').click();
    await page.locator('#premium summary').click();
    await page.waitForFunction(() =>
      document.getElementById('installation-id').textContent.startsWith('QA '),
    );
    const fp = (await page.locator('#installation-id').textContent()).slice(3);
    await q("insert into licensing.admission values($1,now()+interval '1 hour')", [fp]);
    if (manual) {
      await page.locator('#premium-enroll').click();
      await page.getByText('Private assignment verified.').waitFor();
    }
    await page.locator('#t-providers').click();
    return page;
  }
  try {
    const ctx = await context();
    const page = await enroll(ctx, false);
    await shot(page, 'free');
    offline = true;
    await page.click('#lab-unlock-premium');
    await page.getByText(/License service unavailable/).waitFor();
    offline = false;
    const second = await ctx.newPage();
    await second.goto(base + 'shelf.html');
    await Promise.all(
      [page, second].map((pg) => pg.locator('#lab-unlock-premium').evaluate((btn) => btn.click())),
    );
    await page.waitForFunction(() =>
      document.getElementById('lab-license-check').textContent.includes('Waiting'),
    );
    assert.equal(fixture.attempts(), 1);
    assert.equal(opens, 1);
    assert.equal(await page.locator('#lab-unlock-premium').isEnabled(), true);
    await page.reload();
    await page.getByText(/resume test checkout/).waitFor();
    await page.click('#lab-unlock-premium');
    await page.getByText(/resume test checkout/).waitFor();
    assert.equal(opens, 2);
    assert.equal(fixture.attempts(), 1);
    Object.assign(s, { status: 'complete', payment_status: 'paid', payment_intent: 'pi_One' });
    const raw = JSON.stringify(event),
      ts = now();
    await app.webhook(
      utf8(raw),
      't=' +
        ts +
        ',v1=' +
        createHmac('sha256', hook)
          .update(ts + '.' + raw)
          .digest('hex'),
    );
    await page.locator('#lab-manage-license').waitFor({ timeout: 35000 });
    await second.locator('#lab-manage-license').waitFor();
    await shot(page, 'premium');
    await page.reload();
    await page.locator('#lab-manage-license').waitFor();
    const [manage] = await Promise.all([ctx.waitForEvent('page'), page.click('#lab-manage-license')]);
    await manage.setViewportSize({ width: 1380, height: 900 });
    await manage.locator('#active').waitFor();
    assert.equal(await manage.locator('.side-cluddies img').count(), 8);
    await shot(manage, 'manage');
    await manage.click('#reveal');
    await manage.waitForFunction(() => document.getElementById('key').textContent.startsWith('RDN-'));
    assert.ok((await manage.textContent('#key')) === recovery);
    await manage.evaluate(() => dispatchEvent(new Event('blur')));
    assert.ok(!(await manage.textContent('#key')).includes('RDN-'));
    await manage.bringToFront();
    await manage.click('#copy');
    await manage.getByText('License key copied.').waitFor();
    assert.ok(await manage.evaluate(async () => (await navigator.clipboard.readText()).startsWith('RDN-')));
    await manage.evaluate(() => navigator.clipboard.writeText(''));
    const fresh = await context(),
      other = await enroll(fresh);
    const [popup] = await Promise.all([fresh.waitForEvent('page'), other.click('#lab-enter-key')]);
    await popup.setViewportSize({ width: 420, height: 365 });
    await popup.locator('#code').waitFor();
    await shot(popup, 'recovery');
    await popup.fill('#code', 'wrong');
    await popup.click('#activate');
    await popup.getByText(/Check the license key/).waitFor();
    await popup.evaluate((key) => {
      document.getElementById('code').value = key;
    }, recovery);
    await popup.click('#activate');
    await other.locator('#lab-manage-license').waitFor();
    await manage.evaluate(async () => {
      const { keyStore } = await import('/premium.mjs'),
        { sandbox } = await import('/premium-registry.mjs');
      const db = await keyStore(sandbox),
        k = await db.read();
      k.recoveryCode = 'RDN-' + 'x'.repeat(43);
      await db.write(k);
      db.close();
    });
    await manage.bringToFront();
    await manage.click('#reveal');
    await manage.getByText(/A verified key is not available/).waitFor();
    assert.deepEqual(failures, []);
  } finally {
    await browser.close();
    await fixture.db.close();
  }
});

test('Stripe checkout route and mode isolation', () => {
  const host = 'https://checkout.stripe.com';
  for (const route of ['c', 'g']) {
    const url = host + '/' + route + '/pay/cs_test_ABC#fragment';
    assert.equal(checkout(url, 'sandbox'), url);
    assert.throws(() => checkout(url, 'live'));
  }
  for (const url of [host + '/g/pay/cs_live_ABC', host + '/other/pay/cs_test_ABC',
    host + '/g/pay/cs_test_ABC/extra', host + '.invalid/g/pay/cs_test_ABC']) {
    assert.throws(() => checkout(url, 'sandbox'));
  }
});
