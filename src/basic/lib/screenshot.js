import {identityMatches} from './auth.js';
import {fail,safeError} from './common.js';

export const basicScreenshotMethod='basic-provider-upload';

export function createBasicScreenshotTransport(auth,adapters){
 async function authorize({provider,accountId,rootId}){
  const grant=await auth.authorization(provider);
  if(!identityMatches(provider,[accountId,...(rootId?[rootId]:[])],grant.identity))
   throw fail('AUTH_ACCOUNT_CHANGED','The screenshot belongs to the original account and upload root.');
  return grant;
 }
 async function deliver({output,bytes,imageDigest,prior,readOnly,retry,trace}){
  const {target,key,outputId}=output;
  const method=basicScreenshotMethod;
  const result=(state,code,more={})=>({outputId,state,code,method,...more});
  // A retry requires affirmative evidence that the original attempt could not
  // have published. A missing receipt after interruption is never that evidence.
  if(readOnly||retry&&prior?.safeRetry!==true)
   return result('unknown','SCREENSHOT_PUBLICATION_UNCERTAIN');
  if(!(bytes instanceof Uint8Array)||!bytes.length)
   return result('blocked','SCREENSHOT_ORIGINAL_UNAVAILABLE');
  const authStarted=performance.now();
  let grant;
  try{
   grant=await authorize(target);
   trace('AUTHORIZATION','ok',{elapsedMs:performance.now()-authStarted});
  }catch(error){
   const {code}=safeError(error);
   trace('AUTHORIZATION','blocked',{code,elapsedMs:performance.now()-authStarted});
   return result('blocked',code,{failureStage:'authorization',recoverable:true,safeRetry:true});
  }
  const uploadStarted=performance.now();
  let commitStarted=false,acknowledged=false,verificationStarted;
  try{
   const receipt=await adapters[target.provider].upload({
    bytes,filename:key,mime:'image/png',token:grant.accessToken,attemptId:outputId,
    expectedRoot:target.provider==='onedrive'?grant.identity[1]:undefined,
    onCommitting(){
     if(!grant.isCurrent?.())throw fail('AUTH_ACCOUNT_CHANGED','The screenshot authorization changed before upload.');
     commitStarted=true;
    },
    onConfirming(){
     acknowledged=true;
     verificationStarted=performance.now();
     trace('PROVIDER_ACKNOWLEDGED','ok',{bytes:bytes.length,elapsedMs:verificationStarted-uploadStarted});
    }
   });
   if(receipt.confirmed!==true||receipt.provider!==target.provider||!receipt.id||receipt.requestedName!==key||
      receipt.size!==bytes.length||!['provider-checksum','content-readback'].includes(receipt.byteVerification))
    throw Object.assign(fail('CONFIRMATION_MISMATCH','The provider receipt did not confirm the screenshot.'),{uncertain:true});
   trace('BYTE_VERIFICATION','ok',{bytes:receipt.size,elapsedMs:performance.now()-verificationStarted});
   const [accountId,root]=grant.identity;
   return result('confirmed',null,{
    bytes:receipt.size,comparison:'match',checksum:imageDigest,objectId:receipt.id,filename:receipt.name,
    providerAcknowledged:true,verification:receipt.byteVerification,
    destination:{...target,accountId,...(target.provider==='dropbox'?{namespace:root,path:receipt.path??null}:
     target.provider==='onedrive'?{rootId:root}:{})},
   });
  }catch(error){
   const {code}=safeError(error),uncertain=error.uncertain===true||commitStarted&&error.definitive!==true;
   const failureStage=acknowledged?'verification':'upload';
   trace('BASIC_UPLOAD_RESULT',uncertain?'unknown':'failed',{code,elapsedMs:performance.now()-uploadStarted});
   return result(uncertain?'unknown':'failed',code,{failureStage,
    ...(acknowledged?{providerAcknowledged:true}:{}),recoverable:!uncertain,safeRetry:!uncertain});
  }
 }
 return {authorize,deliver};
}
