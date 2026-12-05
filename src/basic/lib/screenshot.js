import {identityMatches} from './auth.js';
import {dropboxHash} from '../providers/index.js';
import {fail,safeError} from './common.js';
import {generalCloud,redownFolder,resolveBasicDestination,screenshotFolderAccessCode} from './destinations.js';
import {captureUuid,screenshotFilename} from '../../cloudflare/screenshot-wire.mjs';

export const basicScreenshotMethod='basic-provider-upload';
const uncertain=()=>fail('SCREENSHOT_PUBLICATION_UNCERTAIN','The original provider publication is unconfirmed.');

export function createBasicScreenshotTransport(auth,adapters,destinations){
 async function authorize({provider,accountId,rootId},trace){
  const grant=auth.screenshotAuthorization?await auth.screenshotAuthorization(provider,trace):await auth.authorization(provider);
  if(!identityMatches(provider,[accountId,...(rootId?[rootId]:[])],grant.identity))
   throw fail('AUTH_ACCOUNT_CHANGED','The screenshot belongs to the original account and upload root.');
  return grant;
 }
 async function deliver({output,captureId,bytes,byteLength,imageDigest,prior,readOnly,retry,trace,persist}){
  const {target,key,outputId}=output;
  const result=(state,code,more={})=>({outputId,state,code,method:basicScreenshotMethod,...more});
  const originalCapture=captureId??outputId?.slice(0,36);
  if(!captureUuid(originalCapture)||!new RegExp('^'+originalCapture+'-[1-9][0-9]*$').test(outputId)||
     key!==screenshotFilename(originalCapture,outputId)){
   return result('blocked','SCREENSHOT_TARGET_INVALID');
  }
  // A recovered in-flight or uncertain attempt can read from its original
  // account, but needs durable pre-write evidence before another upload.
  const reconcile=readOnly||retry&&prior?.safeRetry!==true;
  const adapter=adapters[target.provider];
  if(reconcile&&(!adapter?.reconcileScreenshot||!prior?.commitStarted&&!prior?.acknowledgement))
   return result('unknown','SCREENSHOT_EVIDENCE_UNAVAILABLE');
  const hasBytes=bytes instanceof Uint8Array&&bytes.length>0;
  const size=byteLength??bytes?.length;
  if(!hasBytes&&(!reconcile||!Number.isSafeInteger(size)||size<=0||size>12*1024*1024||
      !/^[a-f0-9]{64}$/.test(imageDigest??'')||target.provider==='dropbox'&&!prior.dropboxContentHash))
   return result(reconcile?'unknown':'blocked',reconcile?'SCREENSHOT_EVIDENCE_UNAVAILABLE':'SCREENSHOT_ORIGINAL_UNAVAILABLE');
  const authStarted=performance.now();
  let grant;
  try{
   grant=await authorize(target,trace);
   trace('AUTHORIZATION','ok',{elapsedMs:performance.now()-authStarted});
  }catch(error){
   const {code}=safeError(error);
   trace('AUTHORIZATION','blocked',{code,elapsedMs:performance.now()-authStarted});
   return result(reconcile?'unknown':'blocked',code,{failureStage:'authorization',
    recoverable:!reconcile,safeRetry:!reconcile});
  }
  let effectiveDestination=prior?.effectiveDestination??output.effectiveDestination;
  if(!reconcile&&output.folderAccessCode&&!effectiveDestination){
   const readiness=await destinations?.prepare(target.provider,grant,{force:true}).catch(()=>null);
   if(!grant.isCurrent()||readiness?.state!=='ready'||!readiness.folder?.id){
    const code=!grant.isCurrent()?'AUTH_ACCOUNT_CHANGED':screenshotFolderAccessCode(readiness)??output.folderAccessCode;
    trace('AUTHORIZATION','blocked',{code});
    return result('blocked',code,{failureStage:'authorization',recoverable:true,safeRetry:true});
   }
   effectiveDestination=resolveBasicDestination(target.provider,grant.identity,target.location,readiness);
  }
  if(effectiveDestination&&!identityMatches(target.provider,
     [effectiveDestination.accountId,...(effectiveDestination.rootId?[effectiveDestination.rootId]:[])],grant.identity))
   return result(reconcile?'unknown':'blocked','AUTH_ACCOUNT_CHANGED',{failureStage:'authorization'});
  if(target.location&&!effectiveDestination)
   effectiveDestination=resolveBasicDestination(target.provider,grant.identity,target.location);
  if(!reconcile&&target.location===redownFolder)
   void destinations?.prepare(target.provider,grant).catch(()=>{});

  const started=performance.now();
  let commitStarted=reconcile&&prior?.commitStarted===true;
  let acknowledgement=prior?.acknowledgement, verificationStarted;
  const signal=AbortSignal.timeout(25000);
  let dropboxContentHash=prior?.dropboxContentHash;
  try{
   if(target.provider==='dropbox'&&hasBytes&&!dropboxContentHash)dropboxContentHash=await dropboxHash(bytes);
   const evidence={byteLength:size,imageDigest,dropboxContentHash};
   const input={bytes,evidence,filename:key,mime:'image/png',token:grant.accessToken,signal,
    expectedRoot:target.provider==='onedrive'?grant.identity[1]:undefined};
   const upload=()=>adapter.upload({...input,destination:effectiveDestination,
     beforeCommit:async()=>{
      if(!grant.isCurrent())throw fail('AUTH_ACCOUNT_CHANGED','The screenshot authorization changed before upload.');
      // Persist both the exact root for a legacy Dropbox binding and the
      // commit fence before the provider receives a potentially final write.
      await persist({commitStarted:true,safeRetry:false,verifiedIdentity:grant.identity,dropboxContentHash,
       ...(effectiveDestination?{effectiveDestination}:{})});
      signal.throwIfAborted();
     },
     onCommitting(){
      if(!grant.isCurrent())throw fail('AUTH_ACCOUNT_CHANGED','The screenshot authorization changed before upload.');
      commitStarted=true;
      trace('BASIC_UPLOAD_SENT','started');
     },
     onConfirming(){
      verificationStarted=performance.now();
      trace('PROVIDER_ACKNOWLEDGED','ok',{bytes:bytes.length,elapsedMs:verificationStarted-started});
     },
     onAcknowledged:async observed=>{
      acknowledgement=observed;
      await persist({acknowledgement,providerAcknowledged:true});
     }
    });
   let receipt;
   if(reconcile)receipt=await adapter.reconcileScreenshot({...input,destination:effectiveDestination,acknowledgement});
   else {
    try{receipt=await upload();}
    catch(error){
     if(!effectiveDestination?.folderId||!error.folderRejected||!grant.isCurrent())throw error;
     const rejected=effectiveDestination;
     const fallbackReason=safeError(error).code;
     effectiveDestination={...resolveBasicDestination(target.provider,grant.identity,generalCloud),fallbackReason};
     commitStarted=false;
     await persist({commitStarted:false,safeRetry:true,effectiveDestination,
      ...(output.fallbackOutputId?{coalescedInto:output.fallbackOutputId}:{})});
     void destinations?.invalidate(target.provider,grant,rejected.folderId,fallbackReason).catch(()=>{});
     if(output.fallbackOutputId)return result('coalesced',null,{effectiveDestination,coalescedInto:output.fallbackOutputId});
     receipt=await upload();
    }
   }
   if(!grant.isCurrent())throw uncertain();
   if(receipt.confirmed!==true||receipt.provider!==target.provider||!receipt.id||receipt.requestedName!==key||
      receipt.size!==size||!['provider-checksum','content-readback'].includes(receipt.byteVerification))
    throw Object.assign(fail('CONFIRMATION_MISMATCH','The provider receipt did not confirm the screenshot.'),{uncertain:true});
   trace('BYTE_VERIFICATION','ok',{bytes:receipt.size,elapsedMs:performance.now()-(verificationStarted??started)});
   const [accountId,root]=grant.identity;
   return result('confirmed',null,{
    bytes:receipt.size,comparison:'match',checksum:imageDigest,objectId:receipt.id,filename:receipt.name,
    providerAcknowledged:verificationStarted!==undefined||!!acknowledgement||prior?.providerAcknowledged===true?true:null,
    verification:receipt.byteVerification,
    ...(effectiveDestination?{effectiveDestination}:{}),
    destination:{...target,...effectiveDestination,accountId,...(target.provider==='dropbox'?{rootId:root,namespace:root,path:receipt.path??null}:
     target.provider==='onedrive'?{rootId:root}:{})},
   });
  }catch(error){
   const {code}=safeError(error);
   if(target.provider==='google'&&error?.httpStatus===401){
    try{await auth.rejectGoogleGrant?.(grant,error);}catch{}
   }
   // Keep the structured diagnosis even when publication remains uncertain.
   // A provider response after dispatch is not permission to replay a write.
   const unknown=reconcile||commitStarted;
   const httpStatus=Number.isInteger(error?.httpStatus)&&error.httpStatus>=100&&error.httpStatus<=599?error.httpStatus:undefined;
   const failureStage=reconcile||verificationStarted!==undefined?'verification':'upload';
   trace('BASIC_UPLOAD_RESULT',unknown?'unknown':'failed',{code,httpStatus,elapsedMs:performance.now()-started});
   return result(unknown?'unknown':'failed',code,{failureStage,commitStarted,httpStatus,
    verifiedIdentity:prior?.verifiedIdentity??grant.identity,dropboxContentHash,
    ...(effectiveDestination?{effectiveDestination}:{}),
    ...(acknowledgement?{acknowledgement,providerAcknowledged:true}:{}),
    recoverable:!unknown,safeRetry:!unknown});
  }
 }
 return {authorize,deliver};
}
