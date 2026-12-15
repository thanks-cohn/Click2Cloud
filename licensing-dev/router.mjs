// Isolated API routing boundary, NOT an HTTP server or a security-qualified API.
// Verifiers and handlers are trusted server-only adapters, never client-supplied.
// Each verifier must validate route-specific identity/proof/signature; each handler validates its own schema and transactions. Missing adapters fail closed.
export const ROUTES=Object.freeze({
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
});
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
   if(!principal||principal.verified!==true||principal.environment!=="test")return fail(401,"AUTHORIZATION_DENIED");
   return await handler({principal,request});
  }catch{return fail(503,"REQUEST_UNSETTLED")}
 }
}
