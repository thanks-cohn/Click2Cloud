import {test} from 'node:test'
import assert from 'node:assert/strict'
import {verify,assertOrigin} from './verify.mjs'
import profiles from './profiles.json' with {type:'json'}
import observations from './observations.json' with {type:'json'}
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

test('complete fixtures and every missing profile field',()=>{
  verify(profiles,observations)
  for(const mode of Object.keys(profiles)) for(const key of Object.keys(profiles[mode])){
    const p=structuredClone(profiles)
    delete p[mode][key]
    assert.throws(()=>verify(p,observations),/fields/)
  }
})
for(const [label,mutate] of Object.entries({
  environment:p=>p.live.LICENSING_ENVIRONMENT='sandbox',
  mode:(_,o)=>o.live.livemode=false,
  project:(p,o)=>{p.live.SUPABASE_PROJECT_ID=o.live.project=o.sandbox.project},
  account:p=>p.live.STRIPE_ACCOUNT_ID=p.sandbox.STRIPE_ACCOUNT_ID,
  price:p=>p.live.STRIPE_PRICE_ID=p.sandbox.STRIPE_PRICE_ID,
  mixedProduct:(_,o)=>o.live.prices[0].product=o.sandbox.product,
  archived:(_,o)=>o.live.prices[0].active=false,
  recurring:(_,o)=>o.live.prices[0].type='recurring',
  currency:p=>p.live.CURRENCY='eur',
  amount:p=>p.live.AMOUNT_MINOR=699,
  duplicate:(_,o)=>o.live.prices.push(o.live.prices[0]),
  endpoint:(_,o)=>o.live.endpoint+='@wrong.invalid',
  events:(_,o)=>o.live.events.pop(),
  api:(_,o)=>o.live.apiVersion=null,
  public:(_,o)=>o.sandbox.access='public',
  gate:p=>p.live.PURCHASE_ENABLED='false',
  issuer:(_,o)=>o.live.issuer=o.sandbox.issuer,
  signer:(_,o)=>o.live.leaf=o.sandbox.leaf,
  trust:p=>p.live.TRUST_ROOT_SHA256=p.sandbox.TRUST_ROOT_SHA256,
  secret:(_,o)=>o.live.secrets.STRIPE_WEBHOOK_SECRET=o.sandbox.secrets.STRIPE_WEBHOOK_SECRET,
  missingSecret:(_,o)=>delete o.live.secrets.LEASE_SIGNER,
  sender:p=>p.live.MAIL_FROM='unverified@example.invalid'
})) test('reject '+label,()=>{
  const [p,o]=structuredClone([profiles,observations])
  mutate(p,o)
  assert.throws(()=>verify(p,o),/Invalid/)
})
test('private QA -> owner live -> QA -> live, rotation, late $1 after $6.99 and rollback',()=>{
  const [p,o]=structuredClone([profiles,observations])
  const old=o.live.prices[0]
  const a={mode:'live',account:o.live.account,project:o.live.project,product:old.product,
    price:old.id,amount:100,currency:'usd',session:'cs_live_Example',payment:'pi_Example'}
  const event={...a}
  for(const route of ['sandbox','live','sandbox','live']){
    p[route].PURCHASE_ENABLED=true
    verify(p,o)
    assertOrigin(o,'live',a,event)
    assert.throws(()=>assertOrigin(o,'sandbox',a,event))
  }
  o.live.secrets.STRIPE_SECRET_KEY='live/STRIPE_SECRET_KEY/v2'
  o.live.prices.push({...old,id:'price_Final',amount:699})
  p.live.STRIPE_PRICE_ID='price_Final'
  p.live.AMOUNT_MINOR=699
  old.active=false
  verify(p,o)
  assertOrigin(o,'live',a,event)
  for(const key of Object.keys(event)) assert.throws(()=>assertOrigin(o,'live',a,{...event,[key]:null}))
  old.active=true
  p.live=profiles.live
  verify(p,o)
  assertOrigin(o,'live',a,event)
})
test('CLI fails without leaking unknown keys, secret values or invalid JSON',()=>{
  for(const input of ['{"privateCanary":"privateCanary"}','privateCanary']){
    const r=spawnSync(process.execPath,['verify.mjs','-','observations.json'],
      {cwd:fileURLToPath(new URL('.',import.meta.url)),encoding:'utf8',input})
    assert.equal(r.status,1)
    assert.doesNotMatch(r.stderr+r.stdout,/privateCanary/)
  }
})
