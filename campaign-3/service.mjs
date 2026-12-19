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
export const events = [
  'checkout.session.completed',
  'checkout.session.expired',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'charge.refunded',
  'refund.created',
  'refund.updated',
  'refund.failed',
  'charge.dispute.created',
  'charge.dispute.updated',
  'charge.dispute.closed',
  'charge.dispute.funds_withdrawn',
  'charge.dispute.funds_reinstated',
];
const uuid = () => crypto.randomUUID();
export function service(
  { p, account, product, price, amount, enabled, certificate, key, hooks, keks, version, publicAdmission = false },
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
    // Refuse to start a sale against a pre-upgrade database.
    need(
      await one(
        "select 1 where has_column_privilege('licensing.events','outcome','UPDATE') and has_column_privilege('licensing.mail','first_try_at','UPDATE')",
      ),
      'CLOSED',
    );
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
    let a = await one("select * from licensing.orders where fp=$1 and state in ('pending','paid')", fp);
    if (offer?.resume) {
      need(a && a.state === 'pending' && a.recovery === recovery, 'REVIEW');
      need(offer.price === a.price && offer.amount === a.amount && offer.currency === 'usd', 'REQUOTE');
    } else
      need(
        offer?.price === current.price && offer.amount === current.amount && offer.currency === 'usd',
        'REQUOTE',
      );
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
        a.price === offer.price &&
        a.amount === offer.amount,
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
  async function paid(a, inspect = false) {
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
    let outcome = 'eligible', lost = false;
    if (c.refunded === true && c.amount_refunded === a.amount) outcome = 'refunded';
    else if (c.refunded !== false || c.amount_refunded !== 0) outcome = 'review';
    else if (c.disputed === true) {
      need(/^ch_[a-zA-Z0-9]+$/.test(c.id));
      const list = await stripe('disputes?charge=' + c.id + '&limit=100');
      need(
        !list.has_more &&
          list.data.length &&
          list.data.every((d) => d.charge === c.id && d.livemode === live),
      );
      lost = list.data.some(d => d.status === 'lost');
      if (!list.data.every((d) => d.status === 'won')) outcome = 'disputed';
    } else need(c.disputed === false);
    if (inspect) return { s, outcome, lost };
    need(outcome !== 'review', 'REVIEW');
    need(outcome === 'eligible', 'REVOKED');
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
    const checkoutEvent = e.type?.startsWith('checkout.session.');
    need(
      events.includes(e.type) &&
        e.livemode === live &&
        (!e.account || e.account === account) &&
        /^evt_[a-zA-Z0-9]+$/.test(e.id) &&
        (checkoutEvent ? sessionId(id) : /^(ch|re|dp)_[a-zA-Z0-9]+$/.test(id)),
    );
    // For non-Checkout events this column stores the original Stripe object identifier.
    const record = await one(
      'insert into licensing.events(id,session) values($1,$2) on conflict(id) do update set id=excluded.id returning *',
      e.id,
      id,
    );
    need(record.session === id);
    if (record.done) return;
    await identity();
    const ev = await stripe('events/' + e.id),
      obj = ev.data.object;
    need(
      ev.id === e.id &&
        ev.type === e.type &&
        obj.id === id &&
        ev.livemode === live &&
        (!ev.account || ev.account === account),
    );
    const finish = async (outcome) => {
      await q('update licensing.events set done=true,outcome=$1 where id=$2', outcome, e.id);
    };
    if (
      checkoutEvent &&
      !live &&
      (await one('select 1 from licensing.legacy_sessions where session=$1', id))
    ) {
      need(obj.metadata?.purpose !== 'redown-sandbox');
      return finish('legacy');
    }
    let sid = id;
    if (!checkoutEvent) {
      const pi = obj.payment_intent;
      if (!pi) return finish('unassociated-review');
      need(/^pi_[a-zA-Z0-9]+$/.test(pi));
      const found = await stripe('checkout/sessions?payment_intent=' + pi + '&limit=2');
      need(!found.has_more && found.data.length <= 1);
      if (!found.data.length) return finish('unassociated-review');
      sid = found.data[0].id;
      need(sessionId(sid) && found.data[0].livemode === live);
    }
    const current = await stripe('checkout/sessions/' + sid);
    need(current.id === sid && current.livemode === live);
    let a = await one('select * from licensing.orders where session=$1', sid);
    if (!a) {
      // A signed delivery can arrive before the create response was saved.
      if (current.metadata?.purpose !== 'redown-' + p.mode) return finish('other');
      need(current.client_reference_id);
      a = await one(
        "select * from licensing.orders where id=$1 and session is null and state='pending' and issuer=$2",
        current.client_reference_id,
        iss,
      );
      need(
        a &&
          !a.legacy &&
          current.amount_total === a.amount &&
          current.currency === 'usd' &&
          current.mode === 'payment',
      );
      a = { ...a, session: sid };
    }
    need(current.client_reference_id === a.id && a.issuer === iss);
    if (current.status === 'expired' && current.payment_status === 'unpaid') {
      if (current.payment_intent) {
        need(/^pi_[a-zA-Z0-9]+$/.test(current.payment_intent));
        const pi = await stripe('payment_intents/' + current.payment_intent);
        need(
          pi.id === current.payment_intent &&
            pi.livemode === live &&
            pi.status === 'canceled' &&
            pi.amount_received === 0,
        );
      }
      need(
        await one(
          "update licensing.orders set state='expired',session=$2 where id=$1 and state in ('pending','expired') and (session is null or session=$2) returning id",
          a.id,
          sid,
        ),
      );
      return finish('expired');
    }
    if (current.payment_status !== 'paid') {
      need(checkoutEvent && a.state === 'pending');
      return finish('unpaid-review');
    }
    const { s, outcome } = await paid(a, true);
    if (!checkoutEvent || (ev.type === 'checkout.session.completed' && obj.payment_status === 'paid'))
      need(s.payment_intent === obj.payment_intent);
    // Event order is never authority. A later win can restore the original license.
    need(
      await one(
        `with settled as (update licensing.orders set session=$4,payment=$1,
      license=case when $5='eligible' then coalesce(license,gen_random_uuid()) else license end,state='paid'
      where id=$2 and (session is null or session=$4) and (state='pending' or (state='paid' and payment=$1)) returning id),
      queued as (update licensing.mail set ready=($5='eligible') where id in(select id from settled) and not sent)
      update licensing.events set done=true,outcome=$5 where id=$3 and exists(select from settled) returning id`,
        s.payment_intent,
        a.id,
        e.id,
        sid,
        outcome,
      ),
    );
  }
  async function drain() {
    // Keep existing sandbox behavior. Production retention is a separately authorized operation.
    if (!live) {
      await q('delete from licensing.mail where expires<=now()');
      await q("delete from licensing.nonces where created<now()-interval '10 minutes'");
    }
    await identity();
    const a =
      await one(`with job as (update licensing.mail set first_try_at=coalesce(first_try_at,now()),tries=tries+1,next_at=now()+interval '5 minutes'
where id=(select id from licensing.mail where (first_try_at is null or first_try_at>now()-interval '23 hours') and ready and not sent and expires>now() and next_at<=now() and tries<12 order by next_at limit 1 for update skip locked) returning id,cipher)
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
    const publiclyAdmitted = live && publicAdmission === true;
    need(allowed || publiclyAdmitted, 'DENIED');
    if (publiclyAdmitted) {
      need(['enroll', 'quote', 'buy', 'claim'].includes(b.action));
      // Global budget first, then fingerprint budget; distinct action buckets protect recovery.
      const group = b.action === 'claim' ? 'claim' : 'checkout';
      const global = await one(
        `insert into licensing.public_budget(scope, bucket, hits)
         values ($1,date_trunc('minute',now()),1)
         on conflict(scope) do update set bucket=excluded.bucket,
           hits=case when public_budget.bucket=excluded.bucket then public_budget.hits+1 else 1 end
         where public_budget.bucket<excluded.bucket or
           (public_budget.bucket=excluded.bucket and public_budget.hits<120)
         returning hits`, 'global:'+group);
      need(global, 'DENIED');
      const individual = await one(
        `insert into licensing.public_budget(scope,bucket,hits)
         values ($1,date_trunc('minute',now()),1)
         on conflict(scope) do update set bucket=excluded.bucket,
           hits=case when public_budget.bucket=excluded.bucket then public_budget.hits+1 else 1 end
         where public_budget.bucket<excluded.bucket or
           (public_budget.bucket=excluded.bucket and public_budget.hits<12)
         returning hits`, 'fp:'+group+':'+fp);
      need(individual, 'DENIED');
    }
    need(
      await one('insert into licensing.nonces(id) values($1) on conflict do nothing returning id', b.request),
    );
    let data = {};
    if (b.action === 'quote') {
      data = await quote();
      if (b.code) {
        need(/^RDN-[A-Za-z0-9_-]{43}$/.test(b.code));
        const prior = await one(
          "select price,amount from licensing.orders where fp=$1 and recovery=$2 and state='pending' and issuer=$3",
          fp,
          hex(await sha(utf8(b.code))),
          iss,
        );
        need(prior, 'REVIEW');
        data = { ...prior, currency: 'usd' };
      }
    } else if (b.action !== 'enroll') {
      need(/^RDN-[A-Za-z0-9_-]{43}$/.test(b.code));
      const recovery = hex(await sha(utf8(b.code)));
      if (b.action === 'buy') data = await start(fp, recovery, b.code, b.offer);
      else {
        need(b.action === 'claim');
        const a = await one('select * from licensing.orders where recovery=$1', recovery);
        if (a?.state === 'expired' && a.fp === fp) data = { expired: true };
        else {
          need(a?.state === 'paid', 'PENDING');
          await identity();
          // Only a refreshing installation can ask for a signed Free transition.
          // Reuse authoritative Stripe verification. Never issue a lease on denial.
          const {outcome,lost} = await paid(a,true);
          need(outcome !== 'review','REVIEW');
          if (outcome !== 'eligible') {
            need(b.transition && b.transition === a.license, 'REVOKED');
            const transition = outcome === 'refunded' || lost ? 'zero' : 'disputed';
            return signed({transition,license:a.license,checkedAt:now()});
          }
          need(a.license, 'REVIEW');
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
    }
    return signed(data);
    async function signed(data) {
      return {
        certificate,
        reply: await seal(
          {
            kind: 'reply',
            iss,
            env: p.mode,
            fp,
            request: b.request,
            until: Math.min(allowed ? Number(allowed.deadline) : now() + 300, now() + 300),
            ...data,
          },
          key,
        ),
      };
    }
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
    return { mode: p.mode, privatePurchases: enabled, publicAdmission: live && publicAdmission === true, sequence: c.seq };
  }
  return { call, webhook, drain, health };
}
