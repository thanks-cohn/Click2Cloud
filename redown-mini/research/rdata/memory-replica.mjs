// Deterministic test adapter only. "owned" is simulated trusted metadata,
// NOT an ownership mechanism for real cloud providers.
export function createMemoryReplica({binding,entry=null}){
 let item=entry&&{...entry,bytes:new Uint8Array(entry.bytes)},rev=0,serial=0;
 const faults={},calls=[];
 const err=code=>Object.assign(Error(code),{code});
 function check(b,method){calls.push(method);if(b!==binding)throw err('AUTH_CHANGED');if(faults[method]==='unavailable')throw err('UNAVAILABLE')}
 const metadata=async b=>{check(b,'metadata');if(faults.duplicate)return {status:'conflict'};return !item?{status:'absent'}:!item.owned?{status:'unowned'}:{status:'owned',id:item.id,version:item.version}};
 function matches(expected){return expected.status==='absent'?!item:item?.owned&&item.id===expected.id&&item.version===expected.version}
 const read=async(b,m)=>{check(b,'read');if(!matches(m))throw err('CONFLICT');return new Uint8Array(item.bytes)};
 const put=async(b,m,bytes)=>{
  check(b,'put');if(faults.put==='conflict'||!matches(m))throw err('CONFLICT');
  item={owned:true,id:item?.id??'item-'+(++serial),version:'v'+(++rev)+'-new',bytes:new Uint8Array(bytes)};
  if(faults.put==='lost')throw err('ACK_LOST');
 };
 const remove=async(b,m)=>{check(b,'remove');if(faults.remove==='conflict'||!matches(m))throw err('CONFLICT');item=null;if(faults.remove==='lost')throw err('ACK_LOST')};
 return {metadata,read,put,remove,calls,faults,peek:()=>item&&{...item,bytes:new Uint8Array(item.bytes)}};
}
