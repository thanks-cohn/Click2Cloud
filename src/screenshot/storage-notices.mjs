import {storageFull} from '../chrome/storage-full.mjs';

// Raw observations hold outcomes, not provider identities. Join against
// immutable plan output IDs, never a guessed provider or a different target.
export function screenshotStorageFailures(job) {
 const targets=new Map((job?.plan?.outputs??[]).map(output=>[output.outputId,output.target?.provider]));
 return (job?.outputs??[]).flatMap(output=>{
  const provider=targets.get(output.outputId);
  // Local download completion already owns local disk-full notices.
  return provider!=='local'&&output.state!=='confirmed'&&output.state!=='coalesced'&&storageFull(provider,output.code)
   ?[{provider,outputId:output.outputId}]:[];
 });
}
