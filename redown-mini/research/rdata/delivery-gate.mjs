// Research contract only. Entitlement comes from a trusted classifier, never UI text.
// An invalid/expired Premium lease is NOT a free entitlement.
import {POOLS} from './accounting.mjs';
const fail=code=>({allow:false,status:code});
export function poolFor(provider,kind){
 const pool=provider+':'+(kind==='native'?'right-click':kind==='screenshot'?'screenshot':'unknown');
 return POOLS.includes(pool)?pool:null;
}
// Narrow, deliberately strict evidence contract for the future operations hook.
// Generic failed receipts, transport errors and timeouts do not prove non-delivery.
export function classifyOutcome(evidence){
 if(evidence?.verified===true&&evidence?.durable===true&&evidence?.kind==='provider_success')return 'verified_success';
 if(evidence?.verified===true&&evidence?.durable===true&&['before_submission','provider_definitive_no_delivery'].includes(evidence?.kind))return 'definitive_no_delivery';
 return 'unknown';
}
export function createDeliveryGate({classify,coordinator,saveTicket,readTicket,clock}){
 async function admit(output){
  if(output?.provider==='local')return {allow:true,status:'ALLOW_LOCAL'};
  const pool=poolFor(output?.provider,output?.kind);
  if(!pool||typeof output.outputId!=='string'||!output.authorityBound)return fail('HOLD_OUTPUT_AUTHORITY');
  const mode=await classify(output);
  if(mode==='premium_valid')return {allow:true,status:'ALLOW_PREMIUM'};
  if(mode!=='free_ready')return fail('HOLD_ENTITLEMENT');
  const result=await coordinator.reserveOutput({pool,outputId:output.outputId,now:clock()});
  if(!result.allow)return fail(result.status);
  // A durable receipt is mandatory before returning dispatch permission.
  // Failure leaves a conservative reservation, never an untracked upload.
  try{await saveTicket(output.outputId,result.ticket)}catch{return fail('HOLD_TICKET_UNCONFIRMED')}
  if(await classify(output)!=='free_ready')return fail('HOLD_ENTITLEMENT_CHANGED');
  return {allow:true,status:'RESERVED'};
 }
 async function complete(output,evidence){
  if(output?.provider==='local')return {status:'LOCAL_EXEMPT'};
  const mode=await classify(output);
  if(mode==='premium_valid')return {status:'PREMIUM_EXEMPT'};
  if(mode!=='free_ready')return {status:'HOLD_ENTITLEMENT'};
  const ticket=await readTicket(output.outputId);
  if(!ticket||ticket.outputId!==output.outputId||ticket.pool!==poolFor(output.provider,output.kind))return {status:'HOLD_TICKET_UNKNOWN'};
  const result=await coordinator.settleOutput({ticket,outcome:classifyOutcome(evidence),now:clock()});
  // Settlement status is independent of the original delivery result.
  return result;
 }
 return {admit,complete};
}
