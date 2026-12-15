// Isolated API routing boundary, NOT an HTTP server or a security-qualified API.
// Verifiers and handlers are trusted server-only adapters, never client-supplied.
// Each verifier must validate route-specific identity/proof/signature; each handler validates its own schema and transactions. Missing adapters fail closed.
const definitions={
  "GET /status": {
    "auth": "owner",
    "handler": "status"
  },
  "POST /checkout": {
    "auth": "owner",
    "handler": "checkout"
  },
  "POST /challenge": {
    "auth": "challenge",
    "handler": "challenge"
  },
  "POST /activate": {
    "auth": "owner",
    "handler": "activate"
  },
  "POST /refresh": {
    "auth": "installation",
    "handler": "refresh"
  },
  "POST /retire": {
    "auth": "fresh_owner",
    "handler": "retire"
  },
  "POST /stripe-webhook": {
    "auth": "stripe_signature",
    "handler": "webhook"
  }
};
export const ROUTES=Object.freeze(Object.fromEntries(Object.entries(definitions).map(([k,v])=>[k,Object.freeze(v)])));
const nonempty=s=>typeof s==='string'&&s.length>0&&s.length<=256;
// This checks adapter output shape only, not cryptographic verification.
function principalAllowed(spec,p){
 if(!p||p.verified!==true||p.environment!=='test'||p.kind!==spec.auth)return false;
 if(spec.auth==='stripe_signature')return nonempty(p.accountId)&&nonempty(p.eventId)&&p.livemode===false;
 if(!nonempty(p.ownerId))return false;
 if(spec.auth==='fresh_owner')return p.fresh===true;
 if(spec.auth==='installation')return nonempty(p.activationId)&&nonempty(p.keyThumbprint)&&nonempty(p.challengeId)&&p.proofVerified===true;
 if(spec.auth==='challenge')return ['activate','refresh'].includes(p.operation)&&(p.operation==='activate'||nonempty(p.activationId));
 return true;
}
export function createRouter(adapters={},config={}){
 return async function route(request){
  const fail=(status,code)=>({status,body:{code}});
  const key=request?.method+" "+request?.path;
  if(!Object.hasOwn(ROUTES,key))return fail(404,"ROUTE_UNKNOWN");
  const spec=ROUTES[key];
  if(config.environment!=="test")return fail(503,"ENVIRONMENT_DISABLED");
  if(spec.handler==="checkout"&&config.sandboxCheckoutEnabled!==true)return fail(503,"PURCHASE_DISABLED");
  const verify=adapters.verify?.[spec.auth],handler=adapters.handlers?.[spec.handler];
  if(typeof verify!=="function"||typeof handler!=="function")return fail(503,"ADAPTER_NOT_CONFIGURED");
  try{
   const principal=await verify(request);
   if(!principalAllowed(spec,principal))return fail(401,"AUTHORIZATION_DENIED");
   return await handler({principal,request});
  }catch{return fail(503,"REQUEST_UNSETTLED")}
 }
}
