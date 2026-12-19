// Read-only sandbox checks. No provider response bodies or customer identifiers in output.
import { events } from './service.mjs';

const ref = 'gkgckwnnecaeyugpyrnt';
const account = 'acct_1NDbyyCddXlFSjNG';
const issuer = 'https://' + ref + '.supabase.co/functions/v1/';
const stripeBase = 'https://api.stripe.com/v1/';
const management = 'https://api.supabase.com/v1/projects/' + ref;
const env = process.env;
class CheckFailure extends Error {}
function requireCheck(ok, label) {
  if (!ok) throw new CheckFailure(label);
}
async function read(path, query) {
  const stripe = path.startsWith(stripeBase);
  const token = stripe ? env.STRIPE_SECRET_KEY : env.SUPABASE_ACCESS_TOKEN;
  requireCheck(token, 'missing management or Stripe binding');
  const response = await fetch(path, {
    redirect: 'error', signal: AbortSignal.timeout(30000),
    method: query ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + token,
      ...(stripe && { 'Stripe-Version': '2025-04-30.basil' }),
      ...(query && { 'Content-Type': 'application/json' }),
    },
    body: query ? JSON.stringify({query}) : undefined,
  });
  requireCheck(response.ok, (stripe ? 'Stripe' : 'Supabase') + ' HTTP ' + response.status);
  return response.json();
}
async function run() {
  requireCheck(env.LICENSING_ENVIRONMENT === 'sandbox' && env.SUPABASE_PROJECT_ID === ref &&
    env.STRIPE_ACCOUNT_ID === account && env.SUPABASE_URL === 'https://' + ref + '.supabase.co', 'bindings');
  const project = await read(management);
  requireCheck(project.id === ref && project.name === 'tinker-licensing-dev' && project.status === 'ACTIVE_HEALTHY', 'project');
  requireCheck((await read(stripeBase + 'account')).id === account &&
    (await read(stripeBase + 'balance')).livemode === false, 'Stripe identity or mode');
  const list = await read(stripeBase + 'webhook_endpoints?limit=100');
  const functions = await read(management + '/functions');
  requireCheck(list.has_more === false, 'incomplete endpoint list');
  for (const [slug, version, suffix, expected] of [
    ['redown-v2', 6, '/stripe', events],
    ['stripe-licensing-webhook-v1', 12, '', ['checkout.session.completed']],
  ]) {
    const fn = functions.find(f => f.slug === slug);
    requireCheck(fn?.version === version && fn.status === 'ACTIVE' && fn.verify_jwt === false, slug + ' deployment');
    const matches = list.data.filter(w => w.url === issuer + slug + suffix);
    const w = matches[0];
    requireCheck(matches.length === 1 && !w.application && w.status === 'enabled' && w.livemode === false &&
      (!suffix || w.api_version === '2025-04-30.basil') && w.enabled_events.length === expected.length &&
      expected.every(name => w.enabled_events.includes(name)), slug + ' destination');
  }
  const [row] = await read(management + '/database/query/read-only', `
    select
    (select count(*) from licensing.admission where until_at>now()) admissions,
    (select count(*) from licensing.events where not done or outcome like '%review') unresolved,
    (select count(*) from licensing.orders where not legacy and state='pending') pending,
    (select count(*) from licensing.mail where ready and not sent) unsent,
    (select count(*) from licensing.mail where expires<now()-interval '2 minutes') overdue,
    (select count(*) from cron.job j where active and schedule='* * * * *'
     and jobname in ('redown-v2-mail','redown-v2-expiry','redown-pre3-expiry')
     and exists(select 1 from cron.job_run_details d where d.jobid=j.jobid
       and d.end_time>now()-interval '3 minutes' and d.status='succeeded')) healthy_jobs,
    (select count(*) from net._http_response where created>now()-interval '5 minutes'
      and (status_code is distinct from 200 or error_msg is not null)) http_errors,
    (select count(*) from net._http_response where created>now()-interval '3 minutes'
      and status_code=200) recent_http_ok`);
  console.log(new Date().toISOString(), row);
  requireCheck(['admissions','unresolved','pending','unsent','overdue','http_errors'].every(k => Number(row[k]) === 0)
    && Number(row.healthy_jobs) === 3 && Number(row.recent_http_ok) > 0, 'inspect sandbox counters');
  console.log('PASS sandbox deployment, subscriptions and idle queue checks');
}
run().catch(e => {
  console.error('ALERT', e instanceof CheckFailure ? e.message : 'connection or unexpected provider response');
  process.exitCode = 1;
});
