import {validateProduct} from '../api/config.mjs';
import {parseScreenshotManifest} from '../screenshot/rules.mjs';
import {onyxArcadePreference} from '../aesthetic/host.mjs';

// Packaged MV3 module. Keep the local route and appearance independent of any
// user record or network request. Local right-click is a built-in native action.
const screenshot = JSON.stringify({
 schemaVersion:1,dedup:true,diagnosticsEnabled:true,defaultHandled:true,defaultRule:0,
 rules:[{name:'Default Screenshots',active:true,websites:[],destinations:[{provider:'local'}]}]
});
const appearance=Object.freeze(onyxArcadePreference('onyx'));
export const recoveryManifest=Object.freeze({
 version:1,
 screenshot,
 appearance,
 configuration(){
  const config=validateProduct({
   product:{theme:'dark',menuCustomized:true,localRouting:true,
    providerVisibility:{cloudflare:false,'google-drive':false,dropbox:false,onedrive:false}},
   configs:{simple:{},nested:{},depth:{}}
  });
  const rule=parseScreenshotManifest(screenshot);
  if(config.product.defaultTarget||rule.rules.length!==1||rule.rules[0].destinations[0]?.provider!=='local'||
   rule.defaultRuleId!==rule.rules[0].ruleId||!rule.defaultHandled||appearance.id!=='onyx-arcade')throw Error('RECOVERY_MANIFEST_INVALID');
  return config;
 }
});
