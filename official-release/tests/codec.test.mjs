// Native UTF-8 in Node; research only. No external state.
import {test} from 'node:test';
import * as model from '../src/rdata/accounting.mjs';
import * as codec from '../src/rdata/codec.mjs';
const text={encode:s=>new TextEncoder().encode(s),decode:b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b)};
const cases=async (m,c,text)=>{
 const results=[];const eq=(a,b,msg)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(msg+': '+JSON.stringify(a)+' != '+JSON.stringify(b))};
 const test=async(n,fn)=>{await fn();results.push(n)};
 const reject=(fn,code)=>{try{fn()}catch(e){eq(e.code??e.message,code,'error');return}throw Error('expected '+code)};
 const anchor='2027-01-31T09:00:00.000Z',now='2027-02-01T09:00:00.000Z',pool=m.POOLS[0];
 const fresh=m.createEnrollment('fixture',anchor);
 let r=m.reserve(fresh,pool,'first',now).record;r=m.settle(r,pool,'first','verified_success',now);r=m.reserve(r,pool,'pending',now).record;r=m.reserve(r,pool,'failed',now).record;r=m.settle(r,pool,'failed','definitive_no_delivery',now);
 const json=c.createJsonV1({text}),reg=c.createRegistry([json]),bytes=reg.encode(r);
 await test('Readable JSON round trip preserves all six pools, journals, dates and revision',()=>{eq(reg.decode(bytes).record,r,'roundtrip');eq(JSON.parse(text.decode(bytes)).schema_version,1,'version');eq(m.available(reg.decode(bytes).record,pool),8,'spendable')});
 await test('Same-format migration idempotent; legal whitespace accepted',()=>{eq([...reg.migrate(bytes)],[...bytes],'idempotent');const compact=text.encode(JSON.stringify(JSON.parse(text.decode(bytes))));eq(reg.decode(compact).record,r,'whitespace');eq([...reg.migrate(compact)],[...compact],'preserved')});
 await test('Unknown version and unrelated payload preserved by refusal',()=>{const obj=JSON.parse(text.decode(bytes));obj.schema_version=2;const unknown=text.encode(JSON.stringify(obj));const prior=[...unknown];eq(reg.detect(unknown).status,'unsupported','unknown version');reject(()=>reg.migrate(unknown),'RDATA_VERSION_UNSUPPORTED');eq([...unknown],prior,'unchanged bytes');eq(reg.detect(text.encode('ordinary user file')).status,'unsupported','not owned')});
 await test('Malformed JSON, invalid UTF8 and bounded byte input fail closed',()=>{eq(reg.detect(text.encode('{')).status,'malformed','invalid JSON');eq(reg.detect(new Uint8Array([123,255])).status,'malformed','invalid UTF8');reject(()=>reg.decode(new Uint8Array(c.MAX_BYTES+1)),'RDATA_SIZE_OR_TYPE');reject(()=>reg.decode(new Uint8Array()),'RDATA_SIZE_OR_TYPE')});
 await test('Tampered count, duplicate key, extra fields and missing journal rejected',()=>{const raw=text.decode(bytes);for(const bad of [raw.replace('"remaining": 9','"remaining": 11'),raw.replace('"schema_version": 1','"schema_version": 1, "schema_version": 1'),raw.replace('"journal": "complete"','"journal": "complete", "unexpected": true'),raw.replace('"journal": "complete",',''),raw.replace('"remaining": 9','"remaining": 9, "remaining": 9')])eq(reg.detect(text.encode(bad)).status,'malformed','reject');});
 await test('Incomplete or unsupported journal never creates a fresh record',()=>{const obj=JSON.parse(text.decode(bytes));obj.journal='legacy-incomplete';reject(()=>reg.decode(text.encode(JSON.stringify(obj))),'RDATA_SCHEMA_INVALID')});
 await test('Alternate codec migrates losslessly with no change to accounting',()=>{
  // Test-only alternate representation: prefixed reversed bytes. Not a production prose codec.
  const alt={id:'fixture-reversed',matches:b=>b[0]===126,encode:rec=>Uint8Array.from([126,...json.encode(rec)].map((v,i,a)=>i===0?v:a[a.length-i])),inspect:b=>json.inspect(Uint8Array.from([...b.slice(1)].reverse()))};
  const mixed=c.createRegistry([json,alt]),changed=mixed.migrate(bytes,alt.id);
  eq(mixed.decode(changed).record,r,'alternate');eq([...mixed.migrate(changed,alt.id)],[...changed],'repeat');eq(mixed.decode(mixed.migrate(changed,c.JSON_V1)).record,r,'back');
  const other=m.reserve(r,m.POOLS[1],'different',now).record;
  const merged=m.reconcile([{replicaId:'a',location:'remote',record:mixed.decode(changed).record},{replicaId:'b',location:'remote',record:mixed.decode(mixed.encode(other)).record}]);
  eq(m.available(merged.record,m.POOLS[1]),9,'mixed encoding merge');eq(m.available(merged.record,pool),8,'old pending intact');
 });
 await test('Lossy codec refused; ambiguous registry detection refused',()=>{const lossy={id:'lossy',matches:b=>b[0]===126,encode:()=>Uint8Array.of(126),inspect:()=>({status:'valid',record:fresh})};const lr=c.createRegistry([json,lossy]);reject(()=>lr.encode(r,'lossy'),'RDATA_CODEC_LOSS');const amb=c.createRegistry([json,{...lossy,matches:()=>true}]);eq(amb.detect(bytes).code,'RDATA_CODEC_AMBIGUOUS','ambiguous')});
 await test('Canonical domain rejects extra fields rather than discarding them',()=>{reject(()=>m.validate({...fresh,unknown:true}),'RECOVERY_PENDING');const x=m.createEnrollment('fixture',anchor);x.pools[pool].extra=true;reject(()=>m.validate(x),'RECOVERY_PENDING')});
 return results;
};
test('RData codec and migration',async t=>{for(const n of await cases(model,codec,text))t.diagnostic(n)});
