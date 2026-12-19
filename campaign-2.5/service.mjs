import { need, now, seal, open, leaf, audience, checkout } from '../redown-mini/src/premium-contract.mjs';
import {
  issueLease,
  verifyWebhookSignature,
  thumb,
  hex,
  sha,
  b64,
  unb64,
  utf8,
} from '../redown-mini/src/premium-crypto.mjs';
const uuid = () => crypto.randomUUID();
export function service(
  { p, account, product, price, amount, enabled, certificate, key, hooks, keks, version },
  query,
  stripe,
  send,
) {
  const live = p.mode === 'live',
    iss = p.issuer;
  const sessionId = (id) =>
    typeof id === 'string' && new RegExp('^cs_' + (live ? 'live' : 'test') + '_[a-zA-Z0-9]+$').test(id);
  const q = (s, ...a) => query(s, a);
  const one = async (...a) => (await q(...a))[0];
  async function identity() {
    need(
      await one(
        'select 1 from licensing.origin where issuer=$1 and mode=$2 and account=$3 and product=$4',
        iss,
        p.mode,
        account,
        product,
      ),
    );
    need((await stripe('account')).id === account && (await stripe('balance')).livemode === live);
  }
  async function quote() {
    need(enabled === true, 'CLOSED');
    return catalog();
  }
  async function catalog() {
    need(
        Number.isSafeInteger(amount) &&
        amount >= 50 &&
        /^price_[A-Za-z0-9]+$/.test(price) &&
        /^prod_[A-Za-z0-9]+$/.test(product),
      'CLOSED',
    );
    await identity();
    const v = await stripe('prices/' + price),
      prod = await stripe('products/' + product);
    need(
      prod.id === product &&
        prod.livemode === live &&
        prod.active === true &&
        v.id === price &&
        v.product === product &&
        v.active === true &&
        v.livemode === live &&
        v.unit_amount === amount &&
        v.currency === 'usd' &&
        v.type === 'one_time' &&
        v.billing_scheme === 'per_unit' &&
        !v.transform_quantity &&
        !v.custom_unit_amount,
    );
    return { price, amount, currency: 'usd' };
  }
  async function crypt(id, text, decrypt = false) {
    const [kid, iv, data] = decrypt
      ? text.split('.')
      : [version, b64(crypto.getRandomValues(new Uint8Array(12)))];
    need(/^v[1-9][0-9]*$/.test(kid) && unb64(keks[kid]).length === 32);
    const op = decrypt ? 'decrypt' : 'encrypt';
    const k = await crypto.subtle.importKey('raw', unb64(keks[kid]), 'AES-GCM', false, [op]);
    const result = await crypto.subtle[op](
      {
        name: 'AES-GCM',
        iv: unb64(iv),
        additionalData: utf8(JSON.stringify([iss, p.mode, account, id, kid])),
      },
      k,
      decrypt ? unb64(data) : utf8(text),
    );
    return decrypt ? new TextDecoder().decode(result) : kid + '.' + iv + '.' + b64(result);
  }
  async function start(fp, recovery, code, offer) {
    if (!live) need(!(await one('select 1 from licensing.legacy_installations where fp=$1', fp)), 'REVIEW');
    need(!(await one('select 1 from licensing.slots where fp=$1 and active', fp)), 'REVIEW');
    const current = await quote();
    need(offer?.price === price && offer.amount === amount && offer.currency === 'usd', 'REQUOTE');
    let a = await one("select * from licensing.orders where fp=$1 and state in ('pending','paid')", fp);
    if (offer.resume) need(!live && a, 'REVIEW');
    if (!a) {
      const id = uuid(),
        cipher = await crypt(id, code);
      // A single statement commits escrow before any Stripe request.
      await q(
        `with created as (insert into licensing.orders(id,issuer,fp,recovery,price,amount)
 values($1,$2,$3,$4,$5,$6) on conflict do nothing returning id)
 insert into licensing.mail(id,cipher) select id,$7 from created`,
        id,
        iss,
        fp,
        recovery,
        price,
        amount,
        cipher,
      );
      a = await one('select * from licensing.orders where fp=$1 and recovery=$2', fp, recovery);
    }
    need(
      a &&
        a.issuer === iss &&
        a.recovery === recovery &&
        a.state === 'pending' &&
        a.price === current.price &&
        a.amount === amount,
      'REVIEW',
    );
    need(await one('select 1 from licensing.mail where id=$1 and expires>now()', a.id));
    if (!a.session) need(Date.now() - Date.parse(a.created) < 23 * 3600000, 'REVIEW');
    const guide = 'https://redown.online/';
    const s = a.session
      ? await stripe('checkout/sessions/' + a.session)
      : await stripe(
          'checkout/sessions',
          {
            mode: 'payment',
            'line_items[0][price]': a.price,
            'line_items[0][quantity]': '1',
            'payment_method_types[0]': 'card',
            'automatic_tax[enabled]': 'false',
            'adaptive_pricing[enabled]': 'false',
            allow_promotion_codes: 'false',
            customer_creation: 'always',
            client_reference_id: a.id,
            'metadata[purpose]': 'redown-' + p.mode,
            success_url: guide + 'how-to-activate.html',
            cancel_url: guide + (live ? '?redown=cancel' : '?redown_sandbox=cancel'),
          },
          'redown-' + p.mode + '-' + a.id,
        );
    need(
      sessionId(s.id) &&
        s.mode === 'payment' &&
        s.livemode === live &&
        s.client_reference_id === a.id &&
        s.amount_total === a.amount &&
        s.currency === 'usd' &&
        s.status === 'open' &&
        s.payment_status === 'unpaid' &&
        (!a.session || a.session === s.id) &&
        new URL(s.url).pathname.endsWith('/pay/' + s.id),
      'REVIEW',
    );
    const url = checkout(s.url, p.mode);
    need(
      await one(
        "update licensing.orders set session=$1 where id=$2 and (session is null or session=$1) and state='pending' returning id",
        s.id,
        a.id,
      ),
    );
    return { url };
  }
  async function paid(a) {
    need(a.issuer === iss && sessionId(a.session));
    const s = await stripe('checkout/sessions/' + a.session);
    need(
      s.id === a.session &&
        s.livemode === live &&
        s.client_reference_id === a.id &&
        s.mode === 'payment' &&
        s.payment_status === 'paid' &&
        s.status === 'complete' &&
        s.currency === 'usd' &&
        s.amount_total === a.amount &&
        /^pi_[a-zA-Z0-9]+$/.test(s.payment_intent) &&
        (!a.payment || a.payment === s.payment_intent),
    );
    const list = await stripe('checkout/sessions/' + a.session + '/line_items?limit=2'),
      item = list.data[0];
    need(
      list.has_more === false &&
        list.data.length === 1 &&
        item.quantity === 1 &&
        item.price.id === a.price &&
        item.price.product === product &&
        item.price.livemode === live &&
        item.currency === 'usd' &&
        item.amount_total === a.amount,
    );
    const intent = await stripe('payment_intents/' + s.payment_intent + '?expand%5B%5D=latest_charge'),
      c = intent.latest_charge;
    need(
      intent.id === s.payment_intent &&
        intent.livemode === live &&
        intent.status === 'succeeded' &&
        intent.customer === s.customer &&
        intent.currency === 'usd' &&
        intent.amount_received === a.amount &&
        c.payment_intent === intent.id &&
        c.livemode === live &&
        c.paid === true &&
        c.amount === a.amount &&
        c.currency === 'usd',
    );
    need(c.refunded === false && c.amount_refunded === 0 && c.disputed === false, 'REVOKED');
    return s;
  }
  async function webhook(bytes, signature) {
    need(
      bytes.length <= 1048576 &&
        signature &&
        signature.length <= 8192 &&
        hooks.length &&
        (
          await Promise.all(
            hooks.map((h) => {
              need(/^whsec_.+/.test(h));
              return verifyWebhookSignature(bytes, signature, h, now());
            }),
          )
        ).some(Boolean),
    );
    const e = JSON.parse(new TextDecoder().decode(bytes)),
      id = e.data.object.id;
    need(
      e.type === 'checkout.session.completed' &&
        e.livemode === live &&
        (!e.account || e.account === account) &&
        /^evt_[a-zA-Z0-9]+$/.test(e.id) &&
        sessionId(id),
    );
    const record = await one(
      'insert into licensing.events(id,session) values($1,$2) on conflict(id) do update set id=excluded.id returning *',
      e.id,
      id,
    );
    need(record.session === id);
    if (record.done) return;
    await identity();
    const ev = await stripe('events/' + e.id);
    need(
      ev.id === e.id &&
        ev.type === e.type &&
        ev.data.object.id === id &&
        ev.livemode === live &&
        (!ev.account || ev.account === account),
    );
    // Only a known legacy session can be acknowledged without a v2 binding.
    if (!live && (await one('select 1 from licensing.legacy_sessions where session=$1', id))) {
      need(ev.data.object.metadata?.purpose !== 'redown-sandbox');
      await q('update licensing.events set done=true where id=$1', e.id);
      return;
    }
    const a = await one('select * from licensing.orders where session=$1', id);
    need(a);
    const s = await paid(a);
    need(s.payment_intent === ev.data.object.payment_intent);
    need(
      await one(
        `with settled as (update licensing.orders set payment=$1,license=coalesce(license,gen_random_uuid()),state='paid'
where id=$2 and (state='pending' or (state='paid' and payment=$1)) returning id),
queued as (update licensing.mail set ready=true where id in(select id from settled))
update licensing.events set done=true where id=$3 and exists(select 1 from settled) returning id`,
        s.payment_intent,
        a.id,
        e.id,
      ),
    );
  }
  async function drain() {
    await q('delete from licensing.mail where expires<=now()');
    await q("delete from licensing.nonces where created<now()-interval '10 minutes'");
    await identity();
    const a =
      await one(`with job as (update licensing.mail set tries=tries+1,next_at=now()+interval '5 minutes'
where id=(select id from licensing.mail where ready and not sent and expires>now() and next_at<=now() and tries<12 order by next_at limit 1 for update skip locked) returning id,cipher)
select o.*,j.cipher from job j join licensing.orders o using(id) where o.state='paid'`);
    if (!a) return;
    const s = await paid(a),
      email = s.customer_details?.email;
    need(typeof email === 'string' && /^[^\s<>@,]+@[^\s<>@,]+$/.test(email));
    const code = await crypt(a.id, a.cipher, true);
    need(hex(await sha(utf8(code))) === a.recovery);
    await send(email, code, 'redown-' + p.mode + '-' + a.license);
    await q('update licensing.mail set sent=true where id=$1', a.id);
  }
  async function call(packet) {
    const b = await open(packet, packet.body.jwk),
      fp = await thumb(b.jwk);
    need(
      b.iss === iss &&
        b.env === p.mode &&
        Number.isInteger(b.time) &&
        Math.abs(now() - b.time) < 120 &&
        b.kind === 'installation',
    );
    need(
      await one(
        'select 1 from licensing.origin where issuer=$1 and mode=$2 and account=$3 and product=$4',
        iss,
        p.mode,
        account,
        product,
      ),
    );
    const c = await leaf(p, certificate);
    need(c.end > now() + 259200);
    await open(await seal({ challenge: b.request }, key), c.jwk);
    const allowed = await one(
      'select extract(epoch from until_at)::bigint as deadline from licensing.admission where fp=$1 and until_at>now()',
      fp,
    );
    need(allowed, 'DENIED');
    need(
      await one('insert into licensing.nonces(id) values($1) on conflict do nothing returning id', b.request),
    );
    let data = {};
    if (b.action === 'quote') data = await quote();
    else if (b.action !== 'enroll') {
      need(/^RDN-[A-Za-z0-9_-]{43}$/.test(b.code));
      const recovery = hex(await sha(utf8(b.code)));
      if (b.action === 'buy') data = await start(fp, recovery, b.code, b.offer);
      else {
        need(b.action === 'claim');
        const a = await one("select * from licensing.orders where recovery=$1 and state='paid'", recovery);
        need(a, 'PENDING');
        await identity();
        await paid(a);
        let slot = await one('select * from licensing.slots where license=$1 and fp=$2', a.license, fp);
        for (let i = 1; !slot && i <= 3; i++) {
          slot =
            (await one(
              'insert into licensing.slots values($1,$2,$3,$4,true) on conflict do nothing returning *',
              a.license,
              fp,
              i,
              uuid(),
            )) || (await one('select * from licensing.slots where license=$1 and fp=$2', a.license, fp));
        }
        need(slot?.active, 'SLOTS');
        const t = now(),
          claims = {
            v: 1,
            kid: c.kid,
            iss,
            aud: audience,
            env: p.mode,
            license: a.license,
            activation: slot.activation,
            cnf: fp,
            recovery_hash: recovery,
            generation: 1,
            policy_version: 1,
            jti: uuid(),
            iat: t,
            refresh_after: t + 86400,
            exp: t + 259200,
          };
        data = {
          license: a.license,
          activation: slot.activation,
          lease: await issueLease(claims, key, c.kid),
        };
      }
    }
    return {
      certificate,
      reply: await seal(
        {
          kind: 'reply',
          iss,
          env: p.mode,
          fp,
          request: b.request,
          until: Math.min(Number(allowed.deadline), now() + 300),
          ...data,
        },
        key,
      ),
    };
  }
  async function health() {
    await identity();
    const c = await leaf(p, certificate);
    need(c.end > now() + 259200);
    await open(await seal({ challenge: uuid() }, key), c.jwk);
    need(
      await one(
        "select 1 from pg_roles where rolname=current_user and not rolsuper and not rolbypassrls and pg_has_role(current_user,'redown_runtime','member') and has_table_privilege('licensing.orders','INSERT') and not has_table_privilege('licensing.origin','UPDATE')",
      ),
    );
    await catalog();
    return { mode: p.mode, privatePurchases: enabled, sequence: c.seq };
  }
  return { call, webhook, drain, health };
}
