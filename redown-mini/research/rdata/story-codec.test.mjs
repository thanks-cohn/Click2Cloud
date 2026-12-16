import {test} from 'node:test';
import * as m from './accounting.mjs';
import * as c from './codec.mjs';
import * as s from './story-codec.mjs';
import * as p from './storage-policy.mjs';
const text={encode:s=>new TextEncoder().encode(s),decode:b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b)};
const cases=async(m,c,s,p,text)=>{
 const passed=[];const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]))};const test=async(n,f)=>{await f();passed.push(n)};const reject=(fn,code)=>{try{fn()}catch(e){eq(e.code??e.message,code);return}throw Error("expected "+code)};
 const anchor='2027-01-01T00:00:00.000Z',now='2027-01-02T00:00:00.000Z',r=m.createEnrollment('fixture',anchor),reg=s.createStoryRegistry({text});
 await test('12 ten-word sentences and six allowance lines',()=>{eq(s.FIXED_TEMPLATE.sentences.map(x=>x.split(/\s+/).length),Array(12).fill(10));eq(s.renderStory(r).filter(x=>x.role==='allowance').map(x=>x.pool),m.POOLS)});
 await test('Each confirmed save removes one word from the correct line; pending is separate',()=>{for(let i=0;i<6;i++){const k=m.POOLS[i],a=m.reserve(r,k,'op',now).record,b=m.settle(a,k,'op','verified_success',now);eq(s.renderStory(a),s.renderStory(r));eq(s.renderStory(b).map(x=>x.text.split(/\s+/).length),Array.from({length:12},(_,j)=>j===2*i+1?9:10));eq(m.available(a,k),9)}});
 await test('Zero remaining words round trips without losing other fields',()=>{let a=r;const k=m.POOLS[0];for(let i=0;i<10;i++)a=m.settle(m.reserve(a,k,'op'+i,now).record,k,'op'+i,'verified_success',now);eq(s.renderStory(a)[1].text,'');eq(reg.decode(reg.encode(a)).record,a)});
 await test('JSON migration preserves explicit ledger and pending state',()=>{const a=m.reserve(r,m.POOLS[2],'pending',now).record;const old=c.createRegistry([c.createJsonV1({text})]).encode(a),bytes=reg.migrate(old);eq(JSON.parse(text.decode(bytes)).ledger.record,a);eq(reg.decode(bytes).record,a);eq([...reg.migrate(bytes)],[...bytes]);eq(reg.decode(reg.migrate(bytes,c.JSON_V1)).record,a)});
 await test('Edited story and unknown template rejected',()=>{const j=JSON.parse(text.decode(reg.encode(r)));j.story[1].text='fake';eq(reg.detect(text.encode(JSON.stringify(j))).code,'RDATA_STORY_MISMATCH');j.template_id='missing';eq(reg.detect(text.encode(JSON.stringify(j))).code,'RDATA_TEMPLATE_UNKNOWN')});
 await test('Replaceable twelve-by-ten template with old template decoding',()=>{const t={id:'future-fixture',sentences:Array(12).fill('One two three four five six seven eight nine ten.')};const next=s.createStoryRegistry({text,templates:[s.FIXED_TEMPLATE,t],writeTemplateId:t.id});eq(next.decode(reg.encode(r)).record,r);eq(JSON.parse(text.decode(next.encode(r))).template_id,t.id);eq(next.decode(next.encode(r)).record,r);reject(()=>s.validateTemplate({...t,sentences:['too short']}),'RDATA_TEMPLATE_INVALID')});
 await test('Four slots maximum, managed folders only',()=>{eq(p.storagePlan([]).length,1);eq(p.storagePlan(['onedrive','google','dropbox','google']),[{provider:'local',key:'redown-mini.rdata.v1'},...['google','dropbox','onedrive'].map(provider=>({provider,folder:'redown',name:'rdata.json'}))]);reject(()=>p.storagePlan(['cloudflare']),'RDATA_PROVIDER_UNKNOWN')});
 return passed;
};
test('fixed story and placement',async t=>{for(const n of await cases(m,c,s,p,text))t.diagnostic(n)});
