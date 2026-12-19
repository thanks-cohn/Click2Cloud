import { premium } from './premium.mjs';
import { message } from './membership.mjs';

export async function checkout(pending, status) {
  return navigator.locks.request('redown-checkout',{ifAvailable:true},async lock=>{
    if (!lock) {
      status.textContent = 'Checkout already opening.';
      return;
    }
    status.textContent = pending ? 'Checking existing checkout…' : 'Checking current price…';
    try {
      const quote = await premium('quote', {resume:pending});
      if (quote.mode === 'live' && !quote.resume &&
          (quote.amount !== 699 || quote.currency !== 'usd' || quote.price !== 'price_1Uo8cwEmcnQuiVpSRlQjNxag'))
        throw Error('REQUOTE');
      status.textContent = 'Opening Stripe Checkout…';
      await premium('buy',quote);
      status.textContent = 'Check your inbox after payment.';
      return true;
    } catch (error) { status.textContent = message(error); }
  });
}
