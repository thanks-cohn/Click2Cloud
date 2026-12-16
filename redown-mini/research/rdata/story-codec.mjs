// Research only: readable story projection, never an independent quota authority.
import {POOLS,validate} from './accounting.mjs';
import {createJsonV1,createRegistry,JSON_V1} from './codec.mjs';
export const STORY_V1='json-story-v1';
export const FIXED_TEMPLATE=Object.freeze({id:'redown-journey-v1',sentences:Object.freeze([
 'ReDown began with a simple wish to make saving easier.',
 'We wanted every little discovery to find its own home.',
 'A small cloud joined us and brought along some smiles.',
 'Sometimes the road was long but we kept moving forward.',
 'Every careful improvement helped our little project grow much stronger.',
 'Each new morning reminded us why this adventure mattered deeply.',
 'Little discoveries deserve a safe place among our favorite memories.',
 'Even ordinary moments can become treasures we cherish for years.',
 "Every picture carries a little piece of someone's wonderful story.",
 'Every saved moment brings another tiny spark into our world.',
 'Thank you for giving our little cloud a home today.',
 'Made with a little love and a lot of love.'
])});
const defaultText={encode:s=>new TextEncoder().encode(s),decode:b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b)};
const fail=code=>Object.assign(Error(code),{code});
const words=s=>typeof s==='string'&&s===s.trim()&&!/[\x00-\x1f\x7f]/u.test(s)&&s.length<=1024?s.split(/\s+/u):[];
export function validateTemplate(t){
 if(!t||typeof t.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(t.id)||!Array.isArray(t.sentences)||t.sentences.length!==12||t.sentences.some(s=>words(s).length!==10))throw fail('RDATA_TEMPLATE_INVALID');
 return Object.freeze({id:t.id,sentences:Object.freeze([...t.sentences])});
}
// Odd numbered lines stay fixed; even lines reflect committed remaining credits.
// Pending reservations reduce availability in the ledger, not the story word count.
export function renderStory(record,template=FIXED_TEMPLATE){
 validate(record);const t=validateTemplate(template);
 return t.sentences.map((s,i)=>i%2===0?{line:i+1,role:'story',text:s}:{line:i+1,role:'allowance',pool:POOLS[(i-1)/2],text:words(s).slice(0,record.pools[POOLS[(i-1)/2]].remaining).join(' ')});
}
export function createStoryRegistry({templates=[FIXED_TEMPLATE],writeTemplateId=FIXED_TEMPLATE.id,text=defaultText}={}){
 const catalog=new Map();
 for(const input of templates){const t=validateTemplate(input);if(catalog.has(t.id))throw fail('RDATA_TEMPLATE_INVALID');catalog.set(t.id,t)}
 if(!catalog.has(writeTemplateId))throw fail('RDATA_TEMPLATE_UNKNOWN');
 const base=createJsonV1({text}),marker='redown-rdata-story';
 const parse=b=>JSON.parse(text.decode(b));
 function isStory(b){try{return parse(b)?.format===marker}catch{return false}}
 const legacy={...base,matches:b=>base.matches(b)&&!isStory(b)};
 function render(record,t){return JSON.stringify({format:marker,schema_version:1,template_id:t.id,story:renderStory(record,t),ledger:parse(base.encode(record))},null,2)+'\n'}
 const compact=s=>s.replace(/"(?:\\[\s\S]|[^"\\])*"|[ \t\r\n]+/g,t=>t.startsWith('"')?t:'');
 const codec={id:STORY_V1,matches:isStory,encode:r=>text.encode(render(r,catalog.get(writeTemplateId))),
 inspect(bytes){
  try{
   const raw=text.decode(bytes),obj=JSON.parse(raw);
   if(obj.schema_version!==1)return {status:'unsupported',code:'RDATA_VERSION_UNSUPPORTED'};
   const t=catalog.get(obj.template_id);if(!t)return {status:'unsupported',code:'RDATA_TEMPLATE_UNKNOWN'};
   const ledger=base.inspect(text.encode(JSON.stringify(obj.ledger)));
   if(ledger.status!=='valid')return ledger;
   if(compact(raw)!==compact(render(ledger.record,t)))return {status:'malformed',code:'RDATA_STORY_MISMATCH'};
   return {status:'valid',record:ledger.record};
  }catch{return {status:'malformed',code:'RDATA_STORY_INVALID'}}
 }};
 const reg=createRegistry([legacy,codec]);
 return {...reg,encode:(r,target=STORY_V1)=>reg.encode(r,target),migrate:(b,target=STORY_V1)=>reg.migrate(b,target)};
}
