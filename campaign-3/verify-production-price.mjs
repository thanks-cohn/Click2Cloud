// Signed public quote only. No checkout, payment, activation, or management token.
import {readFileSync} from 'node:fs';
import {live} from '../redown-mini/src/premium-registry.mjs';
import {pair} from '../redown-mini/src/premium-crypto.mjs';
import {rpc} from '../redown-mini/src/premium.mjs';
const expected=JSON.parse(readFileSync(new URL('./production-price.json',import.meta.url),'utf8'));
if(live.mode!=='live'||live.issuer!=='https://'+expected.project+'.supabase.co/functions/v1/redown-v2')throw Error('Wrong production profile');
const q=await rpc(live,await pair(),'quote');
if(q.price!==expected.price||q.amount!==expected.amountMinor||q.currency!==expected.currency)throw Error('Signed quote does not match intended price');
console.log('PASS signed live price '+(q.amount/100).toFixed(2)+' '+q.currency.toUpperCase());
