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
const sql = (file) => readFileSync(file + '.sql', 'utf8');
async function setup(mode) {
  const db = new PGlite(),
    live = mode === 'live';
  await db.exec(sql('schema'));
  await db.exec(sql('grants'));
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
      url: 'https://checkout.stripe.com/c/pay/' + id + '#redirect',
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
    assert.equal((await q('select * from licensing.events where done')).length, 1);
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
  return { db, q, p, call, keys, begin, finish, recovery, rotate, conf, stripe };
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
create table licensing_dev.checkout_attempts as select 1 id,1 price_binding_id,'cs_test_legacy' stripe_session_id;
alter table licensing_dev.checkout_attempts alter column id type uuid using '00000000-0000-4000-a000-000000000001'::uuid;
alter table licensing_dev.guest_lab_installations alter column attempt_id type uuid using '00000000-0000-4000-a000-000000000001'::uuid;
create table licensing_dev.price_bindings as select 1 id,'price_old' stripe_price_id,699 amount_minor,'acct_sandbox' stripe_account_id,'prod_sandbox' stripe_product_id,false livemode,'usd' currency;
create table licensing_dev.purchases as select 1 id,id checkout_attempt_id,'active' state,'pi_old' stripe_payment_id from licensing_dev.checkout_attempts;
update licensing_dev.purchases set state='paid';
create table licensing_dev.licenses as select 1 purchase_id,gen_random_uuid() id,'active' state;
create table licensing_dev.activations as select id license_id,'historical' key_thumbprint,1 slot_number,gen_random_uuid() id,'active' state from licensing_dev.licenses;
create table licensing_dev.leases as select id activation_id from licensing_dev.activations;
create role legacy_reader; grant usage on schema licensing_dev to legacy_reader;grant select on all tables in schema licensing_dev to legacy_reader;`);
    await db.exec(sql('import'));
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
