// Development-only diagnostic; never ship in ReDown.
// No customer data, payments, arbitrary URLs or credentials in responses/logs.
const expectedAccount = "acct_1NDbyyCddXlFSjNG";
const expectedProject = "gkgckwnnecaeyugpyrnt";
const encoder = new TextEncoder();
function reply(code: string, status: number, fields: Record<string, unknown> = {}) {
  return new Response(JSON.stringify({code,...fields}), {status,headers:{"content-type":"application/json","cache-control":"no-store","x-content-type-options":"nosniff"}});
}
async function equal(a: string, b: string) {
  const [x,y] = await Promise.all([crypto.subtle.digest("SHA-256",encoder.encode(a)),crypto.subtle.digest("SHA-256",encoder.encode(b))]);
  const u=new Uint8Array(x),v=new Uint8Array(y);
  let d=0; for(let i=0;i<u.length;i++)d|=u[i]^v[i]; return d===0;
}
async function admin(req: Request) {
  const legacy=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const bearer=req.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
  const apiKey=req.headers.get("apikey");
  if (legacy && ((bearer && await equal(bearer,legacy)) || (apiKey && await equal(apiKey,legacy)))) return true;
  if (!apiKey) return false;
  try {
    const keys=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    for (const key of Object.values(keys)) {
      if(typeof key==="string" && key.startsWith("sb_secret_") && await equal(apiKey,key)) return true;
    }
  } catch { /* Fail closed. */ }
  return false;
}
async function stripeGet(key:string,path:string){
  return await fetch("https://api.stripe.com"+path,{method:"GET",headers:{authorization:"Bearer "+key,accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(10000)});
}
Deno.serve(async req=>{
  if(req.method!=="POST")return reply("METHOD_NOT_ALLOWED",405);
  if(!(await admin(req)))return reply("ADMIN_REQUIRED",403);
  if(Deno.env.get("SUPABASE_URL")?.replace(/\/$/,"")!=="https://"+expectedProject+".supabase.co")return reply("PROJECT_MISMATCH",409);
  const key=Deno.env.get("STRIPE_SECRET_KEY")?.trim();
  if(!key)return reply("STRIPE_SECRET_MISSING",503);
  if(!/^(sk|rk)_test_/.test(key))return reply("STRIPE_TEST_KEY_REQUIRED",409);
  try{
    const account=await stripeGet(key,"/v1/account");
    if(!account.ok)return reply("STRIPE_ACCOUNT_READ_FAILED",502,{stripe_status:account.status});
    const a=await account.json();
    if(a.id!==expectedAccount)return reply("STRIPE_ACCOUNT_MISMATCH",409);
    const balance=await stripeGet(key,"/v1/balance");
    if(!balance.ok)return reply("STRIPE_MODE_READ_FAILED",502,{stripe_status:balance.status,account_match:true});
    const b=await balance.json();
    if(b.livemode!==false)return reply("STRIPE_MODE_MISMATCH",409);
    return reply("SANDBOX_VERIFIED",200,{account_match:true,livemode:false,read_only:true});
  }catch{return reply("STRIPE_UNAVAILABLE",502);}
});
