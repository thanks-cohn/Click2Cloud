import {targetKey} from '../core/menu-identity.mjs';

// CURRENT already persists these Cloudflare account IDs in schema v1.
// Keep that wire field so existing profiles and compatible builds can read it.
export function redownRoot(accountId) {
  return {provider:'cloudflare',connectionId:'cloudflare:'+accountId,accountId,bucketName:'redown',prefix:''};
}

export function cf_default(product,accountId) {
  return accountId&&product.cloudflare.defaultAccounts?.includes(accountId)?redownRoot(accountId):null;
}

export function rememberCloudflareDefault(product,accountId) {
  if(!cf_default(product,accountId))product.cloudflare.defaultAccounts=[...(product.cloudflare.defaultAccounts??[]),accountId];
}

export function needsCloudflareDefaultRoute(state,target) {
  const {product,configs}=state;
  return !product.localRouting&&product.show.simple&&product.providerVisibility.cloudflare&&
    !product.cloudflare.removed.includes(target.accountId)&&
    !Object.values(configs).some(config=>(config.destinations??config.scopes).some(row=>targetKey(row.target)===targetKey(target)));
}

// Old clearDefault and deletion both wrote the same removal marker. A
// product-only journal transition proves the former. Missing history and any
// later removal of an exact root remain ambiguous.
export async function wasLegacyRoutingClear(current,state,accountId) {
  if(!current.journal||!state.product.cloudflare.removed.includes(accountId))return false;
  let after=0,previousProduct,hasConfigChanges=false,proved=false;
  const key=targetKey(redownRoot(accountId));
  do {
    const page=await current.journal({after,limit:500});
    for(const row of page.rows){
      if(row.kind==='config'){
        hasConfigChanges=true;
        const hadRoot=(row.previous?.destinations??row.previous?.scopes??[]).some(entry=>targetKey(entry.target)===key);
        const keptRoot=(row.current?.destinations??row.current?.scopes??[]).some(entry=>targetKey(entry.target)===key);
        if(hadRoot&&!keptRoot)proved=false;
      }
      if(row.kind!=='product')continue;
      const before=row.previous,now=row.current;
      if(!before?.cloudflare?.removed?.includes(accountId)&&now?.cloudflare?.removed?.includes(accountId))
        proved=!!previousProduct&&previousProduct.revision===before?.revision&&!hasConfigChanges&&
          before.defaultTarget?.provider==='cloudflare'&&before.defaultTarget.accountId===accountId&&now.defaultTarget===null;
      previousProduct=now;
      hasConfigChanges=false;
    }
    after=page.next??null;
  }while(after!==null);
  return proved&&previousProduct?.revision===state.product.revision;
}
