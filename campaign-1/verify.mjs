// Offline consistency only. Errors never contain input values, paths or unexpected field names.
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const modes = ['sandbox','live']
const events = [
  'checkout.session.completed','checkout.session.expired',
  'checkout.session.async_payment_succeeded','checkout.session.async_payment_failed',
  'charge.refunded','refund.created','refund.updated','refund.failed',
  'charge.dispute.created','charge.dispute.updated','charge.dispute.closed',
  'charge.dispute.funds_withdrawn','charge.dispute.funds_reinstated'
]
const secrets = ['STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET','LICENSING_DB_URL',
  'RESEND_API_KEY','LEASE_SIGNER','RECOVERY_KEK']
function requireCheck(ok,label) {
  if (!ok) throw Error('Invalid '+label)
}
function shape(obj,fields,label) {
  requireCheck(obj && typeof obj==='object' && !Array.isArray(obj) &&
    Object.keys(obj).length===fields.length && fields.every(k=>Object.hasOwn(obj,k)),label+' fields')
}
function matches(value,re) {
  return typeof value==='string' && re.test(value)
}
function exactSet(values,expected) {
  return Array.isArray(values) && values.length===expected.length && expected.every(v=>values.includes(v))
}
export function verify(profiles,observations) {
  shape(profiles,modes,'profiles')
  shape(observations,modes,'observations')
  const trust = new Set(), projects = new Set()
  for (const mode of modes) {
    const p=profiles[mode], o=observations[mode], live=mode==='live'
    const check=(ok,label)=>requireCheck(ok,mode+' '+label)
    shape(p,['LICENSING_ENVIRONMENT','SUPABASE_PROJECT_ID','STRIPE_ACCOUNT_ID','STRIPE_PRODUCT_ID',
      'STRIPE_PRICE_ID','AMOUNT_MINOR','CURRENCY','PURCHASE_ENABLED','SIGNING_KID',
      'TRUST_ROOT_SHA256','MAIL_FROM'],mode+' profile')
    shape(o,['project','account','livemode','product','active','prices','endpoint','events',
      'apiVersion','enabled','issuer','audience','kid','root','leaf','verifiedSender','access',
      'schema','secrets'],mode+' observations')
    check(p.LICENSING_ENVIRONMENT===mode && o.livemode===live,'environment')
    check(matches(o.project,/^[a-z]{20}$/) && p.SUPABASE_PROJECT_ID===o.project &&
      !projects.has(o.project) && o.schema==='licensing','project/schema isolation')
    projects.add(o.project)
    const url='https://'+o.project+'.supabase.co/functions/v1/'
    check(o.issuer===url+'licensing-guest-lab-v1' && o.audience==='redown-unlimited','issuer/audience')
    check(o.endpoint===url+'stripe-licensing-webhook-v1' && o.enabled===true &&
      o.apiVersion==='2025-04-30.basil' && exactSet(o.events,events),'webhook URL/version/events')
    check(matches(o.account,/^acct_[a-zA-Z0-9]+$/) && p.STRIPE_ACCOUNT_ID===o.account,'account')
    check(matches(o.product,/^prod_[a-zA-Z0-9]+$/) && p.STRIPE_PRODUCT_ID===o.product && o.active===true,'product')
    check(Array.isArray(o.prices),'price list')
    const seen=new Set()
    for (const v of o.prices) {
      shape(v,['id','product','livemode','active','type','amount','currency'],mode+' price')
      check(matches(v.id,/^price_[a-zA-Z0-9]+$/) && !seen.has(v.id),'price ID')
      seen.add(v.id)
      check(v.product===o.product && v.livemode===live && typeof v.active==='boolean' &&
        v.type==='one_time' && v.currency==='usd' && Number.isSafeInteger(v.amount) &&
        v.amount>=50 && v.amount<=99999999,'price binding')
    }
    const v=o.prices.find(x=>x.id===p.STRIPE_PRICE_ID)
    check(v?.active && v.amount===p.AMOUNT_MINOR && v.currency===p.CURRENCY,'current price/amount/currency')
    check(typeof p.PURCHASE_ENABLED==='boolean' && o.access===(live?'owner-only':'qa-only'),'private purchase gate')
    check(matches(o.kid,new RegExp('^'+mode+'-es256-v[1-9][0-9]*$')) && o.kid===p.SIGNING_KID &&
      p.TRUST_ROOT_SHA256===o.root,'signing key or trust pin')
    for (const digest of [o.root,o.leaf]) {
      check(matches(digest,/^[0-9a-f]{64}$/) && !trust.has(digest),'distinct trust fingerprints')
      trust.add(digest)
    }
    check(o.verifiedSender===p.MAIL_FROM && matches(p.MAIL_FROM,/^[a-z0-9+_-]+@tinker\.services$/),'mail sender')
    shape(o.secrets,secrets,mode+' secret references')
    for (const key of secrets) check(matches(o.secrets[key],new RegExp('^'+mode+'/'+key+'/v[1-9][0-9]*$')),key+' reference')
  }
}

// Fixture assertion for historical lookup. Never authorizes an event or a license.
export function assertOrigin(observations,route,attempt,event) {
  requireCheck(modes.includes(route),'route')
  const o=observations[route]
  const price=o.prices.find(x=>x.id===attempt.price)
  requireCheck(price && attempt.mode===route && attempt.account===o.account &&
    attempt.project===o.project && attempt.product===price.product && price.livemode===o.livemode &&
    attempt.amount===price.amount && attempt.currency===price.currency &&
    matches(attempt.session,route==='live'?/^cs_live_[a-zA-Z0-9]+$/:/^cs_test_[a-zA-Z0-9]+$/) &&
    matches(attempt.payment,/^pi_[a-zA-Z0-9]+$/) &&
    ['mode','account','project','product','price','amount','currency','session','payment'].every(k=>attempt[k]===event[k]),
    'historical origin')
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const args=process.argv.slice(2)
    requireCheck(args.length===0 || args.length===2,'arguments (profiles.json observations.json)')
    const read=(i,name)=>JSON.parse(readFileSync(args[i]==='-'?0:args[i]??new URL(name,import.meta.url),'utf8'))
    verify(read(0,'profiles.json'),read(1,'observations.json'))
    console.log('PASS sandbox + simulated live offline consistency only. No credential or runtime proof.')
  } catch(e) {
    console.error('FAIL',e.constructor===Error && e.message.startsWith('Invalid ')?e.message:'input unreadable or malformed')
    process.exitCode=1
  }
}
