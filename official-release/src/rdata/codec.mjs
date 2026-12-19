// Independent storage-encoding boundary. No browser, provider, payment or runtime imports.
import {POOLS,validate} from './accounting.mjs';
export const MAX_BYTES=1024*1024;
export const JSON_V1='json-v1';
const marker='redown-rdata';
const error=code=>Object.assign(Error(code),{code});
const keys=(x,list)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===[...list].sort().join('|');
const defaultText={encode:s=>new TextEncoder().encode(s),decode:b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b)};
function bounded(bytes){if(!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>MAX_BYTES)throw error('RDATA_SIZE_OR_TYPE');return bytes}
function equal(a,b){return a.length===b.length&&a.every((v,i)=>v===b[i])}
function canonical(r){
 validate(r);
 return {enrollment:r.enrollment,anchor:r.anchor,period:r.period,nextReset:r.nextReset,revision:r.revision,updated:r.updated,
 pools:Object.fromEntries(POOLS.map(k=>{const p=r.pools[k];return [k,{remaining:p.remaining,confirmed:[...p.confirmed],pending:[...p.pending],released:[...p.released]}]}))};
}
// The envelope explicitly declares complete current-period journals. Old/incomplete
// journals and archived periods need an approved future representation and migration.
export function createJsonV1({text=defaultText}={}){
 const render=r=>JSON.stringify({format:marker,schema_version:1,journal:'complete',record:canonical(r)},null,2)+'\n';
 // V1 is a canonical JSON profile. Whitespace outside strings is irrelevant;
 // reordered/duplicate keys, alternate escaping, extra fields and noncanonical
 // values are recovery cases, not evidence-free absence. Never silently discard fields.
 const compact=s=>s.replace(/"(?:\\[\s\S]|[^"\\])*"|[ \t\r\n]+/g,token=>token.startsWith('"')?token:'');
 function inspect(bytes){
  let raw,obj;
  try{raw=text.decode(bytes);obj=JSON.parse(raw)}catch{return {status:'malformed',code:'RDATA_INVALID_JSON'}}
  if(obj?.format!==marker)return {status:'unrecognized',code:'RDATA_FORMAT_UNKNOWN'};
  if(obj.schema_version!==1)return {status:'unsupported',code:'RDATA_VERSION_UNSUPPORTED'};
  if(!keys(obj,['format','schema_version','journal','record'])||obj.journal!=='complete')return {status:'malformed',code:'RDATA_SCHEMA_INVALID'};
  try{
   const record=canonical(obj.record);
   if(compact(raw)!==compact(render(record)))return {status:'malformed',code:'RDATA_NONCANONICAL'};
   return {status:'valid',record};
  }catch{return {status:'malformed',code:'RDATA_SEMANTIC_INVALID'}}
 }
 return {id:JSON_V1,
  // A JSON-looking byte sequence belongs to the JSON family, even when corrupt.
  matches:bytes=>{for(const x of bytes){if([9,10,13,32].includes(x))continue;return x===123||x===91}return false},
  inspect,
  encode:record=>bounded(text.encode(render(record)))
 };
}
export function createRegistry(codecs=[createJsonV1()]){
 const byId=new Map();for(const c of codecs){if(!c||typeof c.id!=='string'||byId.has(c.id)||typeof c.matches!=='function'||typeof c.inspect!=='function'||typeof c.encode!=='function')throw error('RDATA_CODEC_INVALID');byId.set(c.id,c)}
 function detect(bytes){
  try{bounded(bytes)}catch(e){return {status:'malformed',code:e.code}}
  const matches=[...byId.values()].filter(c=>c.matches(bytes));
  if(matches.length!==1)return {status:'unsupported',code:matches.length?'RDATA_CODEC_AMBIGUOUS':'RDATA_FORMAT_UNKNOWN'};
  const c=matches[0];
  try{
   const out=c.inspect(bytes);
   if(out.status!=='valid')return {...out,codec:c.id};
   return {status:'valid',codec:c.id,record:canonical(out.record)};
  }catch{return {status:'malformed',code:'RDATA_SEMANTIC_INVALID',codec:c.id}}
 }
 function decode(bytes){const out=detect(bytes);if(out.status!=='valid')throw error(out.code);return out}
 function encode(record,target=JSON_V1){
  const c=byId.get(target);if(!c)throw error('RDATA_VERSION_UNSUPPORTED');
  const r=canonical(record),bytes=bounded(c.encode(r)),round=decode(bytes);
  if(round.codec!==target||JSON.stringify(canonical(round.record))!==JSON.stringify(r))throw error('RDATA_CODEC_LOSS');
  return bytes;
 }
 function migrate(bytes,target=JSON_V1){
  const source=decode(bytes);
  // Same-format migration is idempotent and preserves original valid bytes.
  if(source.codec===target)return new Uint8Array(bytes);
  const result=encode(source.record,target);
  if(equal(bytes,result))throw error('RDATA_CODEC_AMBIGUOUS');
  return result;
 }
 return {detect,decode,encode,migrate};
}
