import {historyDefaults,validateHistoryPreferences} from '../history/model.mjs';
import {hasVerifiedSave,verifiedSaveTime} from '../history/verified-save.mjs';
import {loadingMedia,loadingVisualSummary,loadingVisualWire} from '../explorer/loading-visual-config.mjs';
import {safeRemoteDiagnostic} from '../../right2cloud-module/src/common.mjs';
// Adapted transaction/journal/desired-applied fences from REDOWN right-click-current.js
// blob 2590a47f7eaa032cbadc18dc2de9e82d8dcc60e5 at 89211efc08bfb6f4370f9293cc98ebea2050f859.
// Chrome and cloud operations stay outside CURRENT; config never carries authorization.
import {modeModules,validateModeConfig,validateBundle,validateGeneration,integer,BACKUP_FORMAT,MAX_RECORDS} from './schema.mjs';
import {encodeBackup,decodeBackup} from './backup.mjs';
import {normalizeTarget,targetKey} from '../core/menu-identity.mjs';
import {operationIdentity} from '../core/boundary-observation.mjs';
import {productState,validateProduct,normalizeDefaultQuick,fail} from '../api/config.mjs';
const request=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
const done=tx=>new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error??Error('CURRENT transaction aborted.'));});
const configurationFailures=new Set(['CONFIGURATION_RECORD_MISSING','CONFIGURATION_CORRUPT','CONFIGURATION_CONFLICT']);
const recoveryKinds=['OWNER_CONFIRMED_REBUILD','VERIFIED_RECOVERY','PACKAGED_LOCAL_RECOVERY'];
const recoveryMarker=value=>value&&['VERIFIED_RECOVERY','PACKAGED_LOCAL_RECOVERY'].includes(value.kind)&&
  typeof value.operationId==='string'&&/^[a-f0-9-]{36}$/.test(value.operationId)?value:null;
const configurationKeys=['product','mode:simple','mode:nested','mode:depth','generation','configurationIntegrity','configurationProvenance','operationalRecoveryPending','journalMeta'];
const error=code=>Object.assign(Error(code==='REVISION_CONFLICT'?'Local state changed; reload before saving.':'Local state operation was not confirmed.'),{code});
export function createCurrentStore({indexedDB=globalThis.indexedDB,dbName='click2cloud-current-v1',sink,clock=()=>Date.now(),fault=()=>{},readEstablishment=async()=>{if(typeof globalThis.chrome?.storage?.local?.get!=='function')return {};const p=await chrome.storage.local.get(['nativeRegistration','currentProvenance']);return {established:!!p.currentProvenance||!!p.nativeRegistration,nativeGeneration:p.nativeRegistration?.desired?.generation??0};},retainEstablishment=async proof=>{if(typeof globalThis.chrome?.storage?.local?.set==='function')await chrome.storage.local.set({currentProvenance:proof});}}={}) {
  let opening;
  const signal=(stage,outcome,code,operationId,revision=0,context={})=>{
    try {const event={stage,outcome,code,operationId,revision,parentOperation:context.parentOperation??0,requires:context.requires??[]};if(typeof sink==='function')return sink(event);else return sink?.emit?.(event);}catch{/* Observations never participate in a state transaction. */}
  };
  const open=()=>{if(opening)return opening;let abandoned=false;const forget=()=>{if(opening===pending)opening=null;};const pending=new Promise((resolve,reject)=>{
    if(!indexedDB){reject(error('STORAGE_UNAVAILABLE'));return;}
    let r;try{r=indexedDB.open(dbName,1);}catch{reject(error('STORAGE_UNAVAILABLE'));return;}
    r.onupgradeneeded=()=>{
      if(abandoned){r.transaction.abort();return;}
      for(const name of ['state','journal','checkpoints'])r.result.createObjectStore(name,{keyPath:name==='journal'?'sequence':'id'});
    };
    r.onsuccess=()=>{const db=r.result;if(abandoned){db.close();forget();return;}db.onclose=forget;db.onversionchange=()=>{db.close();forget();};resolve(db);};
    r.onerror=()=>{forget();reject(error('STORAGE_UNAVAILABLE'));};
    r.onblocked=()=>{abandoned=true;reject(error('STORAGE_UNAVAILABLE'));};
  });opening=pending;pending.catch(()=>{if(!abandoned)forget();});return pending;};
  async function transact(mode,fn,{recoverMissing=false,signal}={}) {
    signal?.throwIfAborted();
    const establishment=await readEstablishment();
    signal?.throwIfAborted();
    if(!opening&&!recoverMissing&&(establishment.established||establishment.nativeGeneration>0)&&typeof indexedDB?.databases==='function'&&!(await indexedDB.databases()).some(d=>d.name===dbName))throw Object.assign(error('CONFIGURATION_RECORD_MISSING'),{origin:'CURRENT_STORE',subreason:'ESTABLISHED_BOUNDARY_MISSING'});
    signal?.throwIfAborted();
    const pending=open(),db=await pending;signal?.throwIfAborted();let tx;try{tx=db.transaction(['state','journal','checkpoints'],mode,mode==='readwrite'?{durability:'strict'}:undefined);}catch(e){if(e.name==='InvalidStateError'){db.close();if(opening===pending)opening=null;}throw e;}const finished=done(tx);
    // Mark rejected completion handled immediately; the originating request still propagates.
    finished.catch(()=>{});
    const abort=()=>{try{tx.abort();}catch{}};
    signal?.addEventListener('abort',abort,{once:true});
    try {
      const stores=Object.assign(Object.fromEntries(['state','journal','checkpoints'].map(name=>[name,tx.objectStore(name)])),{establishment});
      if(mode==='readwrite')for(const name of ['state','journal','checkpoints']){const store=stores[name];stores[name]=new Proxy(store,{get(o,k){if(['put','add','delete'].includes(k))return (...args)=>{const r=o[k](...args);fault(name+':'+k+':'+String(args[0]?.id??args[0]?.kind??'record'),tx);return r;};const v=Reflect.get(o,k,o);return typeof v==='function'?v.bind(o):v;}});}
      const result=await fn(stores,tx);signal?.throwIfAborted();if(mode==='readwrite')fault('beforeCommit',tx);
      await finished;return result;
    } catch(e) {try{tx.abort();}catch{}await finished.catch(()=>{});throw e;}finally{signal?.removeEventListener('abort',abort);}
  }
  const defaultGeneration=()=>({desired:0,applied:null});
  async function append(stores,entry) {
    const meta=(await request(stores.state.get('journalMeta')))?.value??{next:1,evicted:0};
    stores.journal.add({...entry,sequence:meta.next});
    if(meta.next>MAX_RECORDS) {stores.journal.delete(meta.next-MAX_RECORDS);meta.evicted++;}
    stores.state.put({id:'journalMeta',value:{next:meta.next+1,evicted:meta.evicted}});
  }
  /** getConfiguration/listDestinations and every config writer share this read.
   * Missing established rows are a recovery error, never proof of empty settings.
   * Integrity stores record presence only, not a competing copy of destinations.
   */
  async function loadState(stores) {
    // Authorization reads must not deserialize the unbounded remote History.
    // Preserve every existing integrity/establishment guard: exact configuration
    // keys plus all setup evidence, including completed setup and backupRoot.
    // No schema upgrade or migration; historical data remains untouched.
    const ids=['product','mode:simple','mode:nested','mode:depth','generation','configurationIntegrity','configurationProvenance','operationalRecoveryPending','backupRoot'];
    const exact=await Promise.all(ids.map(id=>request(stores.state.get(id))));
    const setup=typeof IDBKeyRange==='function'
      ?await request(stores.state.getAll(IDBKeyRange.bound('setup:','setup:\uffff')))
      :(await request(stores.state.getAll())).filter(r=>r.id.startsWith('setup:'));
    const rows=[...exact.filter(Boolean),...setup],map=Object.fromEntries(rows.map(r=>[r.id,r.value]));
    const proof=stores.establishment??{},configIds=['product','mode:simple','mode:nested','mode:depth','generation'];
    if(proof.uncertain)throw error('CONFIGURATION_CORRUPT');
    const established=proof.established===true||proof.nativeGeneration>0||map.configurationProvenance!==undefined;
    const missing=(subreason)=>{throw Object.assign(error('CONFIGURATION_RECORD_MISSING'),{origin:'CURRENT_STORE',subreason});};
    if(established){for(const id of configIds)if(!Object.hasOwn(map,id)&&!(id.startsWith('mode:')&&map.product?.configs?.[id.slice(5)]))missing('ESTABLISHED_BOUNDARY_MISSING');}
    if(map.configurationProvenance&&(map.configurationProvenance.version!==1||map.configurationProvenance.established!==true))throw error('CONFIGURATION_CORRUPT');
    // A retained checkpoint or generation-only journal is historical evidence too.
    if(!configIds.some(id=>Object.hasOwn(map,id))){
      if((await request(stores.checkpoints.count()))>0||(await request(stores.journal.count()))>0||Object.keys(map).some(k=>k.startsWith('setup:'))||Object.hasOwn(map,'backupRoot'))missing('HISTORICAL_EVIDENCE_WITHOUT_CONFIGURATION');
    }
    if(Object.hasOwn(map,'configurationIntegrity')&&(!map.configurationIntegrity||map.configurationIntegrity.version!==1||!Array.isArray(map.configurationIntegrity.required)||map.configurationIntegrity.required.some(k=>!['product','mode:simple','mode:nested','mode:depth'].includes(k))))throw error('CONFIGURATION_CORRUPT');
    if(Object.hasOwn(map,'product')&&(!map.product||map.product.schemaVersion!==1||!Number.isSafeInteger(map.product.revision)||!map.product.show||!Object.hasOwn(map.product,'defaultTarget')&&!map.product.configs))throw error('CONFIGURATION_CORRUPT');
    const required=new Set(map.configurationIntegrity?.required??[]);
    if(rows.some(r=>r.id.startsWith('setup:')&&r.value?.stage==='complete'))required.add('product');
    // Legacy installations have no marker yet: their own journal is evidence.
    if(!map.configurationIntegrity){for(const j of await request(stores.journal.getAll())){if(j.kind==='product')required.add('product');if(j.kind==='config')required.add('mode:'+j.mode);}}
    for(const id of required)if(!Object.hasOwn(map,id)&&!(id.startsWith('mode:')&&map.product?.configs?.[id.slice(5)]))missing('REQUIRED_RECORD_MISSING');
    const configs={};for(const mode of Object.keys(modeModules)){
      const id='mode:'+mode,raw=Object.hasOwn(map,id)?map[id]:map.product?.configs?.[mode];
      if((Object.hasOwn(map,id)||raw!==undefined)&&(!raw||!Array.isArray(raw[mode==='depth'?'scopes':'destinations'])))throw error('CONFIGURATION_CORRUPT');
      try{configs[mode]=validateModeConfig(mode,raw??modeModules[mode].createConfig());}catch{throw error('CONFIGURATION_CORRUPT');}
      const embedded=map.product?.configs?.[mode];if(Object.hasOwn(map,id)&&embedded){const legacy=validateModeConfig(mode,embedded);if(legacy.revision>=configs[mode].revision&&JSON.stringify(legacy)!==JSON.stringify(configs[mode]))throw error('CONFIGURATION_CONFLICT');}
    }
    if(!Object.hasOwn(map,'generation')&&(map.configurationIntegrity|| (await request(stores.journal.getAll())).some(j=>j.kind==='generation')))missing('GENERATION_RECORD_MISSING');
    const generation=Object.hasOwn(map,'generation')?map.generation:defaultGeneration();try{validateGeneration(generation);}catch{throw error('CONFIGURATION_CORRUPT');}if(proof.nativeGeneration>0&&generation.desired===0)missing('NATIVE_GENERATION_WITH_ZERO_CURRENT');
    let product;try{product=productState(map.product);}catch{throw error('CONFIGURATION_CORRUPT');}return {map,...normalizeDefaultQuick(product,configs),generation};
  }
  // C2C-PERSIST-2: one durable complete boundary, not a shadow configuration.
  function boundary(stores,saved){
    for(const [id,value] of [['product',saved.product],...Object.entries(saved.configs).map(([m,c])=>['mode:'+m,c]),['generation',saved.generation]])
      if(!Object.hasOwn(saved.map,id))stores.state.put({id,value});
    stores.state.put({id:'configurationProvenance',value:{version:1,established:true,...(recoveryKinds.includes(saved.map.configurationProvenance?.kind)?{kind:saved.map.configurationProvenance.kind}:{})}});
    rememberRows(stores,saved.map,['product','mode:simple','mode:nested','mode:depth']);
  }
  async function commitBoundary(fn,options){
    const operationId=operationIdentity(options?.context),started=signal('persistence.commit','started','PERSIST_STARTED',operationId,0,options?.context);
    try{const result=await transact('readwrite',fn,options);
      fault('afterCommit');options?.signal?.throwIfAborted();await read({signal:options?.signal,parentOperation:operationId,requires:started?[started]:[]});
      options?.signal?.throwIfAborted();
      await retainEstablishment({version:1,established:true});signal('persistence.commit','ok','PERSIST_COMMITTED',operationId,result?.after??0,{requires:started?[started]:[]});return result;
    }catch(e){signal('persistence.commit','failed',['CONFIGURATION_RECORD_MISSING','CONFIGURATION_CONFLICT','CONFIGURATION_CORRUPT','REVISION_CONFLICT'].includes(e.code)?e.code:'STORAGE_COMMIT_FAILED',operationId);throw e;}
  }
  function rememberRows(stores,map,ids){const required=[...new Set([...(map.configurationIntegrity?.required??[]),...Object.keys(map).filter(k=>k==='product'||k.startsWith('mode:')),...ids])];stores.state.put({id:'configurationIntegrity',value:{version:1,required}});}
  async function getModeConfig(mode) {
    if(!Object.hasOwn(modeModules,mode))throw error('BACKUP_INVALID');
    return transact('readonly',async stores=>(await loadState(stores)).configs[mode]);
  }
  async function saveModeConfig(mode,config,{expectedRevision}={}) {
    const operationId=operationIdentity();signal('persistence.commit','started','PERSIST_STARTED',operationId);
    try {
      // Validate before entering IDB; unknown fields are rejected, never silently dropped.
      const normalized=validateModeConfig(mode,config);integer(expectedRevision);
      const result=await commitBoundary(async stores=>{
        const saved=await loadState(stores),prior=saved.configs[mode];boundary(stores,saved);
        if((prior?.revision??0)!==expectedRevision)throw error('REVISION_CONFLICT');
        const current=validateModeConfig(mode,{...normalized,revision:expectedRevision+1});
        const at=clock();integer(at);
        const checkpointId=mode+':'+new Date(at).toISOString().slice(0,10);
        if(prior&&!await request(stores.checkpoints.get(checkpointId)))stores.checkpoints.add({id:checkpointId,mode,at,config:prior});
        stores.state.put({id:'mode:'+mode,value:current});rememberRows(stores,saved.map,['mode:'+mode]);
        await append(stores,{kind:'config',mode,at,previous:prior,current});
        return current;
      });
      signal('persistence.commit','ok','PERSIST_COMMITTED',operationId,result.revision);return result;
    } catch(e) {signal('persistence.commit','failed',e?.code==='REVISION_CONFLICT'?'REVISION_CONFLICT':e?.code==='STORAGE_UNAVAILABLE'?'STORAGE_UNAVAILABLE':'STORAGE_COMMIT_FAILED',operationId);throw e;}
  }
  async function generationChange(value,{expectedGeneration,acknowledge=false,signal:abortSignal}={}) {
    const operationId=operationIdentity();signal('persistence.commit','started','PERSIST_STARTED',operationId);
    try {
      integer(value);if(!acknowledge)integer(expectedGeneration);
      const result=await commitBoundary(async stores=>{
        const saved=await loadState(stores);boundary(stores,saved);const previous=saved.generation;
        if(acknowledge&&value!==previous.desired||!acknowledge&&(expectedGeneration!==previous.desired||value<=previous.desired))throw error('REVISION_CONFLICT');
        if(acknowledge&&previous.applied===value)return previous;
        const current=acknowledge?{...previous,applied:value}:{desired:value,applied:previous.applied};
        validateGeneration(current);stores.state.put({id:'generation',value:current});
        await append(stores,{kind:'generation',mode:null,at:clock(),previous,current});return current;
      });
      signal('persistence.commit','ok','PERSIST_COMMITTED',operationId,result.desired);return result;
    } catch(e) {signal('persistence.commit','failed',e?.code==='REVISION_CONFLICT'?'REVISION_CONFLICT':'STORAGE_COMMIT_FAILED',operationId);throw e;}
  }
  async function read(context={}) {
    const operationId=operationIdentity(context),started=context.observe===false?0:signal('persistence.read','started','CURRENT_READ_STARTED',operationId,0,context);
    try{const result=await transact('readonly',async stores=>{const {map,configs,product,generation}=await loadState(stores);return {schemaVersion:1,...(recoveryMarker(map.operationalRecoveryPending)?{operationalRecoveryPending:true}:{}),configurationOrigin:recoveryKinds.includes(map.configurationProvenance?.kind)?map.configurationProvenance.kind:'UNKNOWN_OR_LEGACY',configurationState:Object.hasOwn(map,'product')||Object.keys(map).some(k=>k.startsWith('mode:'))?'ESTABLISHED_VALID':'FRESH_VERIFIED',configs,product,generation,requiresReconnect:true,journalEvicted:map.journalMeta?.evicted??0};},{signal:context.signal});if(context.observe!==false)signal('persistence.read','ok','CURRENT_READ_VALID',operationId,result.product.revision,{...context,requires:started?[started]:[]});return result;}
    catch(e){if(context.observe!==false)signal('persistence.read','failed',['CONFIGURATION_RECORD_MISSING','CONFIGURATION_CORRUPT','CONFIGURATION_CONFLICT'].includes(e.code)?e.code:'STORAGE_UNAVAILABLE',operationId);throw e;}
  }
  async function journal({after=0,limit=100}={}) {
    integer(after);if(!Number.isSafeInteger(limit)||limit<1||limit>500)throw error('BACKUP_INVALID');
    return transact('readonly',async stores=>{
      const meta=(await request(stores.state.get('journalMeta')))?.value??{next:1,evicted:0};
      const rows=await request(stores.journal.getAll()),matching=rows.filter(row=>row.sequence>after),page=matching.slice(0,limit);
      return {rows:page,next:matching.length>limit?page.at(-1).sequence:null,complete:matching.length<=limit,oldestSequence:rows[0]?.sequence??meta.next,evicted:meta.evicted,gaps:after< (rows[0]?.sequence??1)-1?['JOURNAL_EVICTED']:[]};
    });
  }
  async function bundle() {
    return transact('readonly',async stores=>{
      await loadState(stores);
      const [rows,journal,checkpoints]=await Promise.all([request(stores.state.getAll()),request(stores.journal.getAll()),request(stores.checkpoints.getAll())]);
      const map=Object.fromEntries(rows.map(row=>[row.id,row.value])),configs={};
      for(const mode of Object.keys(modeModules)){const c=map['mode:'+mode]??map.product?.configs?.[mode];if(c)configs[mode]=c;}
      return validateBundle({format:BACKUP_FORMAT,schemaVersion:1,requiresReconnect:true,exportedAt:clock(),configs,product:productState(map.product),generation:map.generation??defaultGeneration(),journal,journalEvicted:map.journalMeta?.evicted??0,checkpoints});
    });
  }
  async function exportEncrypted(options={}) {
    const operationId=operationIdentity();signal('persistence.backup','started','BACKUP_STARTED',operationId);
    try {
      if(options.authorized!==true)throw error('BACKUP_AUTH_REQUIRED');
      const result=await encodeBackup(await bundle(),options);signal('persistence.backup','ok','BACKUP_ENCRYPTED',operationId);return result;
    } catch(e) {signal('persistence.backup',e?.code==='BACKUP_AUTH_REQUIRED'?'blocked':'failed',e?.code==='BACKUP_AUTH_REQUIRED'?'BACKUP_AUTH_REQUIRED':'BACKUP_INVALID',operationId);throw e;}
  }
  async function restoreEncrypted(text,options={}) {
    const operationId=operationIdentity();signal('persistence.restore','started','RESTORE_STARTED',operationId);
    try {
      const restored=await decodeBackup(text,options);
      await commitBoundary(async (stores,tx)=>{
        const rows=await request(stores.state.getAll());
        if(stores.establishment.established||stores.establishment.nativeGeneration>0||rows.some(r=>r.id.startsWith('setup:'))||await request(stores.journal.count())||await request(stores.checkpoints.count()))throw error('RESTORE_RECOVERY_REQUIRED');
        if(rows.some(row=>row.id.startsWith('mode:')||['product','generation','configurationIntegrity'].includes(row.id)))throw error('RESTORE_NOT_EMPTY');
        for(const [mode,value] of Object.entries(restored.configs))stores.state.add({id:'mode:'+mode,value});
        stores.state.put({id:'product',value:productState(restored.product)});rememberRows(stores,{},['product',...Object.keys(restored.configs).map(m=>'mode:'+m)]);
        stores.state.add({id:'generation',value:{desired:restored.generation.desired,applied:null}});
        const next=(restored.journal.at(-1)?.sequence??restored.journalEvicted)+1;
        stores.state.put({id:'journalMeta',value:{next,evicted:restored.journalEvicted}});
        for(const row of restored.journal)stores.journal.add(row);
        for(const row of restored.checkpoints)stores.checkpoints.add(row);
        boundary(stores,{map:Object.fromEntries(rows.map(r=>[r.id,r.value])),product:productState(restored.product),configs:Object.fromEntries(Object.keys(modeModules).map(m=>[m,restored.configs[m]??modeModules[m].createConfig()])),generation:{desired:restored.generation.desired,applied:null}});
        if(restored.generation.applied!==null)await append(stores,{kind:'generation',mode:null,at:clock(),previous:restored.generation,current:{desired:restored.generation.desired,applied:null}});
        fault('beforeRestoreCommit',tx);
      });
      signal('persistence.restore','ok','RESTORE_REQUIRES_RECONNECT',operationId);return read();
    } catch(e) {signal('persistence.restore',e?.code==='BACKUP_AUTH_REQUIRED'?'blocked':'failed',e?.code==='BACKUP_AUTH_REQUIRED'?'BACKUP_AUTH_REQUIRED':'MIGRATION_QUARANTINED',operationId);throw e;}
  }
  // All modes, preferences and replay record share one CURRENT transaction.
  async function commitProduct({product,configs,expectedRevision,idempotencyKey,fingerprint,traceContext,destinationSelection,cloudflareSetup}) {
    const normalized=productState(product);
    const normalizedConfigs={};
    for(const mode of Object.keys(modeModules))normalizedConfigs[mode]=validateModeConfig(mode,configs[mode]);
    return commitBoundary(async stores=>{
      const durable=await loadState(stores);boundary(stores,durable);
      const retry=(await request(stores.state.get('retry:'+idempotencyKey)))?.value;
      if(retry){if(retry.fingerprint!==fingerprint)fail('IDEMPOTENCY_CONFLICT');return {...retry,replayed:true};}
      const savedProduct=(await request(stores.state.get('product')))?.value;
      const previous=durable.product;
      for(const mode of Object.keys(modeModules))if(normalizedConfigs[mode].revision!==durable.configs[mode].revision)fail('REVISION_CONFLICT');
      if(previous.revision!==expectedRevision)fail('REVISION_CONFLICT');
      if(cloudflareSetup){
        const {accountId,idempotencyKey,sessionId,record}=cloudflareSetup;
        const pointer=(await request(stores.state.get('setup:initialization:'+accountId)))?.value;
        const id='setup:'+accountId+':'+idempotencyKey;
        const prior=(await request(stores.state.get(id)))?.value;
        if(pointer?.idempotencyKey!==idempotencyKey||!prior||prior.accountId!==accountId||
           targetKey(prior.target)!==targetKey(record.target))fail('DESTINATIONS_CHANGED_DURING_SETUP');
        if(prior.sessionId&&prior.sessionId!==sessionId)fail('AUTHORIZATION_REVOKED');
        stores.state.put({id,value:{...record,sessionId}});
      }
      const current=productState({...normalized,revision:expectedRevision+1});
      stores.state.put({id:'product',value:current});rememberRows(stores,durable.map,['product',...Object.keys(modeModules).map(m=>'mode:'+m)]);
      for(const [mode,config] of Object.entries(normalizedConfigs)) {
        const prior=(await request(stores.state.get('mode:'+mode)))?.value??savedProduct?.configs?.[mode]??null;
        if(!Object.hasOwn(durable.map,'mode:'+mode)||JSON.stringify(prior)!==JSON.stringify(config)) {
          const next=validateModeConfig(mode,{...config,revision:(prior?.revision??0)+1});
          stores.state.put({id:'mode:'+mode,value:next});
          await append(stores,{kind:'config',mode,at:clock(),previous:prior,current:next});
        }
      }
      await append(stores,{kind:'product',mode:null,at:clock(),previous,current});
      const receipt={fingerprint,before:previous.revision,after:current.revision,idempotencyKey,
        ...(destinationSelection?{destinationSelection}:{})};
      stores.state.put({id:'retry:'+idempotencyKey,value:receipt});
      const keys=await request(stores.state.getAllKeys());
      const retries=keys.filter(k=>String(k).startsWith('retry:'));
      if(retries.length>256)stores.state.delete(retries[0]);
      return receipt;
    },{context:traceContext});
  }
  // Explicit inspection only. Values/paths/accounts never enter metadata diagnostics.
  async function inspect(){
    const databases=typeof indexedDB?.databases==='function'?await indexedDB.databases():null;
    if(databases&&!databases.some(d=>d.name===dbName)){const proof=await readEstablishment();return {state:proof.established||proof.nativeGeneration>0?'ESTABLISHED_MISSING':'FRESH_VERIFIED',database:{present:false,name:dbName},records:{},journal:{count:0},checkpoints:{count:0}};}
    return transact('readonly',async stores=>{
      const rows=await request(stores.state.getAll()),journal=await request(stores.journal.getAll()),checkpoints=await request(stores.checkpoints.getAll()),map=Object.fromEntries(rows.map(r=>[r.id,r.value]));
      let state='ESTABLISHED_VALID',code,subreason;
      try{await loadState(stores);if(!rows.some(r=>['product','generation','configurationIntegrity','configurationProvenance'].includes(r.id)||r.id.startsWith('mode:')))state='FRESH_VERIFIED';}
      catch(e){if(!configurationFailures.has(e.code))throw e;code=e.code;subreason=e.subreason;state=code==='CONFIGURATION_RECORD_MISSING'?'ESTABLISHED_MISSING':code==='CONFIGURATION_CONFLICT'?'RECOVERY_CONFLICT':'ESTABLISHED_CORRUPT';}
      const gen=map.generation;
      return {state,configurationOrigin:recoveryKinds.includes(map.configurationProvenance?.kind)?map.configurationProvenance.kind:'UNKNOWN_OR_LEGACY',...(code?{code}:{}),...(subreason?{subreason}:{}),database:{name:dbName,present:true,version:1,stores:['state','journal','checkpoints'],sameOriginDatabaseCount:databases?.length??null},records:Object.fromEntries(['product','mode:simple','mode:nested','mode:depth','generation','configurationIntegrity','configurationProvenance'].map(k=>[k,Object.hasOwn(map,k)])),remainingRecords:rows.length,generation:gen&&Number.isSafeInteger(gen.desired)?{desired:gen.desired,applied:Number.isSafeInteger(gen.applied)?gen.applied:null}:null,journal:{count:journal.length,firstSequence:Number.isSafeInteger(journal[0]?.sequence)?journal[0].sequence:null,lastSequence:Number.isSafeInteger(journal.at(-1)?.sequence)?journal.at(-1).sequence:null},checkpoints:{count:checkpoints.length},establishment:{external:stores.establishment.established===true,nativeGeneration:Number.isSafeInteger(stores.establishment.nativeGeneration)?stores.establishment.nativeGeneration:null},native:stores.establishment.native??null,nativeRelation:Number.isSafeInteger(gen?.desired)&&stores.establishment.nativeGeneration>0&&stores.establishment.nativeGeneration!==gen.desired?'NATIVE_REGISTRATION_STALE':null,internalRecovery:{journalPresent:journal.length>0,checkpointsPresent:checkpoints.length>0,completeness:'NOT_PROVEN'}};
    });
  }
  // Private owner evidence: never returned by diagnostics/API. Retained only in a
  // user-authorized external directory before an explicit recovery apply.
  async function evidence(){if(typeof indexedDB?.databases==='function'&&!(await indexedDB.databases()).some(d=>d.name===dbName))return {schemaVersion:1,database:dbName,establishment:await readEstablishment(),state:[],journal:[],checkpoints:[],preservationCoverage:'JSON_RECORDS_EXACT_OPAQUE_HANDLES_UNCHANGED_IN_ORIGINAL_DATABASE'};return transact('readonly',snapshotEvidence);}
  async function snapshotEvidence(s){const state=await request(s.state.getAll());return {schemaVersion:1,database:dbName,establishment:s.establishment,state:state.map(r=>['directory','file'].includes(r.value?.kind)&&typeof r.value?.isSameEntry==='function'?{id:r.id,value:{opaqueFilesystemHandle:true,kind:r.value.kind}}:r),journal:await request(s.journal.getAll()),checkpoints:await request(s.checkpoints.getAll()),preservationCoverage:'JSON_RECORDS_EXACT_OPAQUE_HANDLES_UNCHANGED_IN_ORIGINAL_DATABASE'};}
  // A small evidence boundary for operational recovery. Independent History,
  // transfer receipts, credentials and setup records are outside the reset.
  async function recoveryEvidence(stores){
    const rows=(await Promise.all(configurationKeys.map(key=>request(stores.state.get(key))))).filter(Boolean);
    return {rows,establishment:stores.establishment,journal:await request(stores.journal.getAll()),
      checkpoints:await request(stores.checkpoints.getAll())};
  }
  async function inspectOperational(signal){
    const databases=typeof indexedDB?.databases==='function'?await indexedDB.databases():null;
    signal?.throwIfAborted();
    if(databases&&!databases.some(entry=>entry.name===dbName)){
      const establishment=await readEstablishment();
      return {condition:establishment.established?'CONFIGURATION_RECORD_MISSING':'FRESH_VERIFIED',
        evidence:{rows:[],establishment,journal:[],checkpoints:[]}};
    }
    return transact('readonly',async stores=>{
      const evidence=await recoveryEvidence(stores);
      const marker=recoveryMarker(evidence.rows.find(row=>row.id==='operationalRecoveryPending')?.value);
      try{
        const {product,configs,generation}=await loadState(stores);
        return {condition:'READABLE',evidence,marker,configuration:{product,configs,generation}};
      }catch(cause){
        if(!configurationFailures.has(cause.code))throw cause;
        return {condition:cause.code,evidence,marker};
      }
    },{signal});
  }
  function verifiedOperationalCandidate({rows,journal,checkpoints}){
    try{
      const map=Object.fromEntries(rows.map(({id,value})=>[id,value]));
      const latest={configs:{}};
      let generation;
      for(const row of journal){
        if(row.kind==='operational-reset'){
          Object.assign(latest,structuredClone(row.current.configuration));
          generation=row.current.generation;
        }else if(row.kind==='product')latest.product=row.current;
        else if(row.kind==='config')latest.configs[row.mode]=row.current;
        else if(row.kind==='generation')generation=row.current;
      }
      if(!latest.product||!generation||Object.keys(latest.configs).length!==3)return null;
      const candidate=validateProduct(latest);
      validateBundle({format:BACKUP_FORMAT,schemaVersion:1,requiresReconnect:true,exportedAt:clock(),
        ...candidate,generation,journal,journalEvicted:map.journalMeta?.evicted??0,checkpoints});
      const entries=[['product',candidate.product],...Object.entries(candidate.configs).map(([mode,config])=>['mode:'+mode,config])];
      if(entries.some(([key,value])=>Object.hasOwn(map,key)&&JSON.stringify(map[key])!==JSON.stringify(value)))return null;
      if(checkpoints.some(({mode,config})=>config?.revision>candidate.configs[mode]?.revision))return null;
      return candidate;
    }catch{return null;}
  }
  async function commitOperational({candidate,evidence,kind,operationId,manifestVersion,signal,traceContext}){
    const baseline=validateProduct(candidate);
    const receipt=await commitBoundary(async stores=>{
      const actual=await recoveryEvidence(stores);
      if(JSON.stringify(actual)!==JSON.stringify(evidence))fail('RECOVERY_EVIDENCE_CHANGED');
      const map=Object.fromEntries(actual.rows.map(({id,value})=>[id,value]));
      const floors=(key,values)=>Math.max(0,...values.map(value=>value?.[key]).filter(value=>Number.isSafeInteger(value)&&value>=0));
      const reset=kind==='PACKAGED_LOCAL_RECOVERY';
      const configurations=actual.journal.flatMap(row=>row.kind==='operational-reset'?[row.current.configuration]:[]);
      const productFloor=floors('revision',[map.product,...configurations.map(row=>row.product),
        ...actual.journal.filter(row=>row.kind==='product').map(row=>row.current)]);
      let survivingProduct;
      if(reset&&map.product?.schemaVersion===1)try{survivingProduct=productState(map.product);}catch{}
      const preserved=survivingProduct?{
        view:survivingProduct.view,explorerLayout:survivingProduct.explorerLayout,
        favorites:survivingProduct.favorites,autoOpenAttention:survivingProduct.autoOpenAttention,
        recovery:{...survivingProduct.recovery,buckets:[]}
      }:{};
      const product={...baseline.product,...preserved,
        revision:Math.max(productFloor,baseline.product.revision,actual.establishment.nativeRevision??0)+1};
      const configs=Object.fromEntries(Object.entries(baseline.configs).map(([mode,config])=>['mode:'+mode,
        {...config,revision:floors('revision',[config,map['mode:'+mode],...configurations.map(row=>row.configs[mode]),
          ...actual.journal.filter(row=>row.kind==='config'&&row.mode===mode).map(row=>row.current),
          ...actual.checkpoints.filter(row=>row.mode===mode).map(row=>row.config)])+1}]));
      const restored=validateProduct({product,configs:Object.fromEntries(Object.entries(configs).map(([key,value])=>[key.slice(5),value]))});
      const generation={desired:Math.max(actual.establishment.nativeGeneration??0,floors('desired',[
        map.generation,...actual.journal.filter(row=>row.kind==='generation').map(row=>row.current),
        ...actual.journal.filter(row=>row.kind==='operational-reset').map(row=>row.current.generation)]))+1,applied:null};
      validateGeneration(generation);
      for(const [id,value] of [['product',restored.product],...Object.entries(restored.configs).map(([mode,config])=>['mode:'+mode,config]),['generation',generation]])
        stores.state.put({id,value});
      stores.state.put({id:'configurationProvenance',value:{version:1,established:true,kind}});
      stores.state.put({id:'operationalRecoveryPending',value:{kind,operationId,manifestVersion}});
      rememberRows(stores,{},['product','mode:simple','mode:nested','mode:depth']);
      await append(stores,{kind:'operational-reset',mode:null,at:clock(),previous:null,current:{configuration:restored,generation}});
      return {after:restored.product.revision,generation:generation.desired};
    },{recoverMissing:true,signal,context:traceContext});
    return receipt;
  }
  async function verifyRecoveryHistory(signal){
    const key='historyPreferences';
    const expected=await transact('readwrite',async stores=>{
      const existing=(await request(stores.state.get(key)))?.value;
      let preferences;
      try{preferences=validateHistoryPreferences(existing??historyDefaults);}
      catch{preferences={...historyDefaults};}
      stores.state.put({id:key,value:preferences});
      return preferences;
    },{signal});
    const readback=await transact('readonly',stores=>request(stores.state.get(key)),{signal});
    if(JSON.stringify(readback?.value)!==JSON.stringify(expected))fail('HISTORY_STORAGE_UNAVAILABLE');
  }
  async function finishOperational(operationId,signal){
    return transact('readwrite',async stores=>{
      const row=await request(stores.state.get('operationalRecoveryPending'));
      if(row?.value?.operationId===operationId)stores.state.delete(row.id);
    },{signal});
  }
  async function readRecoveryCandidate(){
    const e=await evidence(),latest={configs:{}};let generation;
    for(const row of e.journal){if(row.kind==='operational-reset'){Object.assign(latest,structuredClone(row.current.configuration));generation=row.current.generation;}else if(row.kind==='product')latest.product=row.current;else if(row.kind==='config')latest.configs[row.mode]=row.current;else if(row.kind==='generation')generation=row.current;}
    if(!latest.product||!generation||Object.keys(latest.configs).sort().join()!=='depth,nested,simple')return null;
    const normalized=validateProduct(latest);
    validateBundle({format:BACKUP_FORMAT,schemaVersion:1,requiresReconnect:true,exportedAt:clock(),...normalized,generation,journal:e.journal,journalEvicted:e.state.find(r=>r.id==='journalMeta')?.value.evicted??0,checkpoints:e.checkpoints});
    return normalized;
  }
  async function recoverProduct({candidate,expectedEvidence,idempotencyKey,fingerprint,generationFloor=0,kind='VERIFIED_RECOVERY',traceContext}){
    const restored=validateProduct(candidate);integer(generationFloor);if(!['VERIFIED_RECOVERY','OWNER_CONFIRMED_REBUILD'].includes(kind))throw error('BACKUP_INVALID');
    return commitBoundary(async stores=>{
      const retry=(await request(stores.state.get('retry:'+idempotencyKey)))?.value;
      if(retry){if(retry.fingerprint!==fingerprint)fail('IDEMPOTENCY_CONFLICT');return {...retry,replayed:true};}
      const actual=await snapshotEvidence(stores);
      if(JSON.stringify(actual)!==JSON.stringify(expectedEvidence))fail('RECOVERY_EVIDENCE_CHANGED');
      const map=Object.fromEntries(actual.state.map(r=>[r.id,r.value]));
      // Never overwrite a surviving choice, even when another row is missing.
      for(const [id,value] of [['product',restored.product],...Object.entries(restored.configs).map(([m,c])=>['mode:'+m,c])]){
        if(Object.hasOwn(map,id)&&JSON.stringify(map[id])!==JSON.stringify(value))fail('CONFIGURATION_CONFLICT');
      }
      for(const [id,value] of [['product',restored.product],...Object.entries(restored.configs).map(([m,c])=>['mode:'+m,c])])stores.state.put({id,value});
      const generation={desired:Math.max(generationFloor,Number.isSafeInteger(map.generation?.desired)?map.generation.desired:0,...actual.journal.filter(r=>r.kind==='generation'&&Number.isSafeInteger(r.current?.desired)).map(r=>r.current.desired)),applied:null};validateGeneration(generation);
      stores.state.put({id:'generation',value:generation});
      // Preserve journals/checkpoints verbatim. They are historical evidence, not
      // silently rewritten into a fictional replay of this restore.
      stores.state.put({id:'configurationProvenance',value:{version:1,established:true,kind}});
      rememberRows(stores,{},['product','mode:simple','mode:nested','mode:depth']);
      const receipt={fingerprint,before:null,after:restored.product.revision,idempotencyKey,recoveryKind:kind};
      stores.state.put({id:'retry:'+idempotencyKey,value:receipt});return receipt;
    },{recoverMissing:true,context:traceContext});
  }
  // Cursor projection over the existing canonical records: bounded page memory,
  // no new History database/index or destructive migration. Diagnostic reads keep
  // their original operation-ID cursor; customer cursors bind timestamp + ID.
  async function customerHistoryPage(stores,{cursor,limit=100}) {
    const order=(a,b)=>b.at-a.at||a.operationId.localeCompare(b.operationId);
    let after=null;if(cursor){try{after=JSON.parse(decodeURIComponent(cursor.slice(8)));if(!cursor.startsWith('history:')||!Array.isArray(after)||!Number.isFinite(after[0])||typeof after[1]!=='string')throw Error();}catch{throw error('HISTORY_CURSOR_INVALID');}}
    const boundary=after&&{at:after[0],operationId:after[1]},best=[];
    const legacy=(await request(stores.state.get('remoteResults')))?.value??[];
    const consider=async row=>{
      if(row.kind==='readiness'||boundary&&order(row,boundary)<=0)return;
      if(row.kind==='depth-click'&&row.cause&&((await request(stores.state.get('remote-result:'+row.cause)))||legacy.some(r=>r.operationId===row.cause)))return;
      const existing=best.findIndex(r=>r.operationId===row.operationId);if(existing>=0)best.splice(existing,1);
      best.push(row);best.sort(order);if(best.length>limit+1)best.pop();
    };
    for(const row of legacy)if(!await request(stores.state.get('remote-result:'+row.operationId)))await consider(row);
    await new Promise((resolve,reject)=>{
      const r=stores.state.openCursor(IDBKeyRange.bound('remote-result:','remote-result:\uffff'));
      r.onerror=()=>reject(r.error);r.onsuccess=()=>{const c=r.result;if(!c){resolve();return;}consider(c.value.value).then(()=>c.continue(),reject);};
    });
    const items=best.slice(0,limit),last=items.at(-1);return {items,nextCursor:best.length>limit?'history:'+encodeURIComponent(JSON.stringify([last.at,last.operationId])):null};
  }
  return Object.freeze({
    createReceiptDelivery:(scope,operationId,at)=>transact('readwrite',async ({state})=>{
      const id='receipt-delivery:'+scope+':'+operationId;
      if(await request(state.get(id)))return false;
      state.add({id,value:{scope,operationId,state:'dispatching',updatedAt:at}});
      state.add({id:'receipt-pending:'+scope+':'+operationId,value:{scope,operationId}});
      return true;
    }),
    updateReceiptDelivery:(scope,operationId,patch)=>transact('readwrite',async ({state})=>{
      const id='receipt-delivery:'+scope+':'+operationId;
      const old=(await request(state.get(id)))?.value;
      if(!old||!['dispatching','download-requested'].includes(old.state))return old;
      const value={...old,...patch};
      state.put({id,value});
      if(value.state==='download-requested')state.put({id:'receipt-chrome-id:'+value.downloadId,value:{scope,operationId}});
      else{
        state.delete('receipt-pending:'+scope+':'+operationId);
        if(value.downloadId!==undefined)state.delete('receipt-chrome-id:'+value.downloadId);
      }
      return value;
    }),
    readReceiptDelivery:(scope,operationId)=>transact('readonly',async ({state})=>
      (await request(state.get('receipt-delivery:'+scope+':'+operationId)))?.value),
    receiptDeliveryForDownload:id=>transact('readonly',async ({state})=>
      (await request(state.get('receipt-chrome-id:'+id)))?.value),
    pendingReceiptDeliveries:()=>transact('readonly',async ({state})=>{
      const pending=await request(state.getAll(IDBKeyRange.bound('receipt-pending:','receipt-pending:\uffff')));
      return Promise.all(pending.map(async ({value})=>
        (await request(state.get('receipt-delivery:'+value.scope+':'+value.operationId)))?.value));
    }),
    // Structured-cloned destination handles live only while a download is
    // pending. The intent and receipt remain readable without cloud access.
    stageDownloadHandle:(id,handle)=>transact('readwrite',async ({state})=>{
      const range=IDBKeyRange.bound('download-picker:','download-picker:\uffff');
      await new Promise((resolve,reject)=>{
        const scan=state.openCursor(range);
        scan.onerror=()=>reject(scan.error);
        scan.onsuccess=()=>{const cursor=scan.result;if(!cursor){resolve();return;}
          if(cursor.value.value.expiresAt<=clock())cursor.delete();cursor.continue();};
      });
      state.add({id:'download-picker:'+id,value:{handle,expiresAt:clock()+120_000}});
    }),
    discardDownloadHandle:id=>transact('readwrite',({state})=>{state.delete('download-picker:'+id);}),
    admitDownload:job=>transact('readwrite',async ({state})=>{
      const pickerKey='download-picker:'+job.jobId;
      const picker=(await request(state.get(pickerKey)))?.value;
      if(!picker||picker.expiresAt<=clock())fail('DOWNLOAD_DESTINATION_PERMISSION_REQUIRED');
      const active=(await request(state.get('download-active')))?.value??[];
      if(active.length>=2)fail('DOWNLOAD_QUEUE_FULL');
      state.add({id:'download-job:'+job.jobId,value:job});
      state.add({id:'download-sink:'+job.jobId,value:picker.handle});
      state.delete(pickerKey);
      state.put({id:'download-active',value:[...active,job.jobId]});
      return job;
    }),
    readDownload:jobId=>transact('readonly',async ({state})=>(await request(state.get('download-job:'+jobId)))?.value),
    readDownloadSink:jobId=>transact('readonly',async ({state})=>(await request(state.get('download-sink:'+jobId)))?.value),
    readDownloadDelivery:jobId=>transact('readonly',async ({state})=>(await request(state.get('download-delivery:'+jobId)))?.value),
    readDownloadInventory:jobId=>transact('readonly',async ({state})=>(await request(state.get('download-inventory:'+jobId)))?.value),
    activeDownloads:()=>transact('readonly',async ({state})=>{
      const active=(await request(state.get('download-active')))?.value??[];
      return Promise.all(active.map(async id=>(await request(state.get('download-job:'+id)))?.value));
    }),
    recentDownloads:(limit=40)=>transact('readonly',async ({state})=>{
      const rows=[];
      await new Promise((resolve,reject)=>{
        const scan=state.openCursor(IDBKeyRange.bound('download-job:','download-job:\uffff'));
        scan.onerror=()=>reject(scan.error);
        scan.onsuccess=()=>{const cursor=scan.result;if(!cursor){resolve();return;}
          rows.push(cursor.value.value);
          rows.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
          if(rows.length>limit)rows.pop();
          cursor.continue();};
      });
      return rows;
    }),
    updateDownload:(jobId,expected,patch,{inventory,delivery,terminal=false}={})=>transact('readwrite',async ({state})=>{
      const id='download-job:'+jobId;
      const old=(await request(state.get(id)))?.value;
      if(!old||!expected.includes(old.state))return null;
      const job={...old,...patch,updatedAt:clock()};
      state.put({id,value:job});
      if(inventory)state.add({id:'download-inventory:'+jobId,value:inventory});
      if(delivery)state.add({id:'download-delivery:'+jobId,value:delivery});
      if(terminal){
        const active=(await request(state.get('download-active')))?.value??[];
        state.put({id:'download-active',value:active.filter(id=>id!==jobId)});
        state.delete('download-sink:'+jobId);
      }
      return job;
    }),
    admitCloudflareSave:job=>commitBoundary(async s=>{
      const saved=await loadState(s);boundary(s,saved);
      const key='cloudflare-save:'+job.operationId;
      const active=(await request(s.state.get('cloudflare-save-active')))?.value??[];
      if(active.length>=32)fail('RESOURCE_BUSY');
      if(await request(s.state.get(key)))fail('OPERATION_ID_REUSED');
      s.state.add({id:key,value:{...job,stage:'preparing',attempt:0,at:clock()}});
      s.state.put({id:'cloudflare-save-active',value:[...active,job.operationId]});
    }),
    readCloudflareSaves:()=>transact('readonly',async ({state})=>{
      const active=(await request(state.get('cloudflare-save-active')))?.value??[];
      return (await Promise.all(active.map(id=>request(state.get('cloudflare-save:'+id))))).filter(Boolean).map(row=>row.value);
    }),
    advanceCloudflareSave:(operationId,expected,patch)=>transact('readwrite',async ({state})=>{
      const id='cloudflare-save:'+operationId,current=(await request(state.get(id)))?.value;
      if(!current||!expected.includes(current.stage))return null;
      if(patch){
        const next={...current,...patch};
        state.put({id,value:next});
        return next;
      }
      const active=(await request(state.get('cloudflare-save-active')))?.value??[];
      state.delete(id);
      state.put({id:'cloudflare-save-active',value:active.filter(id=>id!==operationId)});
      return current;
    }),
    recordRemoteResult:async (value,{onVerified}={})=>{
      const {row,firstVerified}=await transact('readwrite',async s=>{
        if(typeof value.operationId!=='string'||!value.operationId)fail('OPERATION_INVALID');
        const stored=(await request(s.state.get('remote-result:'+value.operationId)))?.value;
        const legacy=async()=>((await request(s.state.get('remoteResults')))?.value??[])
          .find(receipt=>receipt.operationId===value.operationId);
        const previous=stored??(await legacy());
        if(previous?.localUpload&&value.localUpload){
          const a=previous.localUpload,b=value.localUpload;
          if(a.batchId!==b.batchId||a.index!==b.index||a.mode!==b.mode||a.size!==b.size||a.key!==b.key||
             targetKey(a.source)!==targetKey(b.source)||a.sourceSha256&&a.sourceSha256!==b.sourceSha256||
             a.allocatedKey&&a.allocatedKey!==b.allocatedKey)
            fail('OPERATION_BINDING_MISMATCH');
          if(previous.state==='verified')return {row:previous};
          if(a.commitRequested===true&&b.commitRequested===false)fail('OPERATION_COMMIT_REGRESSION');
        }
        const retryPrecommit=value.localUpload?.retryPrecommit===true&&['cancelled','failed'].includes(previous?.state)&&
          previous.localUpload?.commitRequested===false&&value.localUpload.batchId===previous.localUpload.batchId&&
          value.localUpload.key===previous.localUpload.key&&targetKey(value.localUpload.source)===targetKey(previous.localUpload.source);
        if(value.state==='pending'&&previous&&previous.state!=='pending'&&!retryPrecommit)return {row:previous};
        const updatedAt=clock();
        const row={...previous,kind:value.kind==='screenshot-to-cloud'?'screenshot-to-cloud':value.kind==='depth-click'?'depth-click':value.kind==='readiness'?'readiness':value.kind==='file-action'?'file-action':'save',
          operationId:value.operationId,state:value.state,code:value.code,cause:value.cause,
          ...(safeRemoteDiagnostic(value.diagnostic)?{diagnostic:safeRemoteDiagnostic(value.diagnostic)}:{}),
          destination:value.destination,receipt:value.receipt,proofKind:value.proofKind,durationMs:value.durationMs,remotePending:value.remotePending===true||undefined,
          timings:value.timings,stage:value.stage,bytes:value.bytes,historyContext:value.historyContext??previous?.historyContext,
          attemptedFilename:value.attemptedFilename??previous?.attemptedFilename,saveMode:value.saveMode??previous?.saveMode,
          ...((value.localUpload??previous?.localUpload)?{localUpload:value.localUpload??previous.localUpload}:{}),
          ...(value.kind==='screenshot-to-cloud'?{screenshot:value.screenshot}:{}),at:previous?.at??updatedAt,updatedAt};
        let priorTime=verifiedSaveTime(previous);
        const verified=hasVerifiedSave(row);
        // Old CURRENT builds stored these receipts in a single History entry.
        if(priorTime===undefined&&stored&&verified)priorTime=verifiedSaveTime(await legacy());
        const firstVerified=priorTime===undefined&&verified;
        if(firstVerified||priorTime!==undefined)row.badgeVerifiedAt=priorTime??updatedAt;
        s.state.put({id:'remote-result:'+value.operationId,value:row});
        return {row,firstVerified};
      });
      if(firstVerified&&onVerified){
        try{void Promise.resolve(onVerified(row)).catch(()=>{});}catch{/* Badge failures cannot alter a committed receipt. */}
      }
      return row;
    },
    readQueueHistorySource: ({key,legacyOffset}={})=>transact('readonly',async s=>{
      const prefix='remote-result:';
      if(!key){
        const legacy=(await request(s.state.get('remoteResults')))?.value??[];
        const offset=legacyOffset??0;
        if(offset<legacy.length){
          const rows=[];
          for(const row of legacy.slice(offset,offset+100)){
            if(!await request(s.state.get(prefix+row.operationId)))rows.push(row);
          }
          return {rows,next:{legacyOffset:offset+100}};
        }
      }
      return new Promise((resolve,reject)=>{
        const rows=[];
        const r=s.state.openCursor(IDBKeyRange.bound(key??prefix,prefix+'\uffff',!!key));
        r.onerror=()=>reject(r.error);
        r.onsuccess=()=>{
          const item=r.result;
          if(!item||rows.length===100)return resolve({rows,next:item?{key:prefix+rows.at(-1).operationId}:null});
          rows.push(item.value.value);
          item.continue();
        };
      });
    }),
    readRemoteResult:operationId=>transact('readonly',async s=>(await request(s.state.get('remote-result:'+operationId)))?.value??((await request(s.state.get('remoteResults')))?.value??[]).find(r=>r.operationId===operationId)??null),
    readRemoteResultsById:ids=>transact('readonly',async s=>{
      const results=await Promise.all(ids.map(id=>request(s.state.get('remote-result:'+id))));
      if(results.every(Boolean))return results.map(row=>row.value);
      const legacy=new Map(((await request(s.state.get('remoteResults')))?.value??[]).map(row=>[row.operationId,row]));
      return results.map((row,index)=>row?.value??legacy.get(ids[index])??null);
    }),
    countRemoteResults:matches=>transact('readonly',async s=>{
      const legacy=new Map(((await request(s.state.get('remoteResults')))?.value??[]).map(row=>[row.operationId,row]));
      let count=0;
      await new Promise((resolve,reject)=>{
        const r=s.state.openCursor(IDBKeyRange.bound('remote-result:','remote-result:\uffff'));
        r.onerror=()=>reject(r.error);
        r.onsuccess=()=>{
          const cursor=r.result;if(!cursor){resolve();return;}
          try{
            const row=cursor.value.value;
            legacy.delete(row.operationId);
            if(matches(row))count++;
            cursor.continue();
          }catch(error){reject(error);}
        };
      });
      for(const row of legacy.values())if(matches(row))count++;
      return count;
    }),
    readScreenshotReceipts:()=>transact('readonly',async ({state})=>{
      const receipts=[];
      let size=0;
      const scan=state.openCursor(IDBKeyRange.bound('remote-result:','remote-result:\uffff'));
      await new Promise((resolve,reject)=>{
        scan.onerror=()=>reject(scan.error);
        scan.onsuccess=()=>{
          const cursor=scan.result;
          if(!cursor){resolve();return;}
          const row=cursor.value.value;
          if(row.kind==='screenshot-to-cloud'&&row.screenshot){
            size+=JSON.stringify(row.screenshot).length*2;
            if(size>32*1024*1024){reject(error('SCREENSHOT_RECEIPT_EXPORT_TOO_LARGE'));return;}
            receipts.push(row.screenshot);
          }
          cursor.continue();
        };
      });
      return receipts.sort((a,b)=>b.plan.startedAt.localeCompare(a.plan.startedAt));
    }),
    readRemoteResults:({cursor,limit,customer=false}={})=>transact('readonly',async s=>{if(customer&&typeof s.state.openCursor==='function'&&typeof IDBKeyRange==='function')return customerHistoryPage(s,{cursor,limit});const rows=await request(s.state.getAll()),legacy=rows.find(x=>x.id==='remoteResults')?.value??[],all=[...new Map([...legacy,...rows.filter(x=>x.id.startsWith('remote-result:')).map(x=>x.value)].map(x=>[x.operationId,x])).values()].sort((a,b)=>b.at-a.at||a.operationId.localeCompare(b.operationId));if(limit===undefined)return all;const visible=customer?all.filter(r=>r.kind!=='readiness'&&(r.kind!=='depth-click'||!r.cause||!all.some(s=>s.operationId===r.cause))):all;const start=cursor?visible.findIndex(x=>x.operationId===cursor)+1:0,items=visible.slice(start,start+limit);return {items,nextCursor:start+limit<visible.length?items.at(-1)?.operationId:null};}),
    readHistoryPreferences:()=>transact('readonly',async s=>{
      const saved=(await request(s.state.get('historyPreferences')))?.value;
      return saved?{...saved,expandScreenshotHostURL:saved.expandScreenshotHostURL===true}:{...historyDefaults};
    }),
    setHistoryPreferences:value=>transact('readwrite',async s=>{
      const validated=validateHistoryPreferences(value);
      if(value.expandScreenshotHostURL===undefined){
        const saved=(await request(s.state.get('historyPreferences')))?.value;
        validated.expandScreenshotHostURL=saved?.expandScreenshotHostURL===true;
      }
      s.state.put({id:'historyPreferences',value:validated});
      return validated;
    }),
    readGalleryLoadingVisual:async(includeMedia=false,context='gallery')=>{
      const id=context==='history'?'historyLoadingVisual':'galleryLoadingVisual';
      const mode=context==='history'?'harmonic':'math';
      const value=await transact('readonly',async s=>(await request(s.state.get(id)))?.value??{revision:0,mode});
      return loadingVisualWire(value,includeMedia,mode);
    },
    setGalleryLoadingVisual:async input=>{
      const id=input.context==='history'?'historyLoadingVisual':'galleryLoadingVisual';
      const mode=input.context==='history'?'harmonic':'math';
      const media=input.media?loadingMedia(input.media):null;
      return transact('readwrite',async s=>{
        const old=(await request(s.state.get(id)))?.value??{revision:0,mode};
        const summary=loadingVisualSummary(old,mode);
        if(input.expectedRevision!==summary.revision)throw error('REVISION_CONFLICT');
        const value={revision:summary.revision+1,mode:input.mode,
          ...(!input.removeMedia&&old.media?{media:old.media}:{}),...(media?{media}:{})};
        const updated=loadingVisualSummary(value,mode);
        if(value.mode==='media'&&!updated.media)throw error('LOADING_MEDIA_REQUIRED');
        s.state.put({id,value});
        return updated;
      });
    },
    readExplorerLocation:()=>transact('readonly',async s=>(await request(s.state.get('explorerLocation')))?.value??null),
    writeExplorerLocation:target=>transact('readwrite',async s=>{const value=normalizeTarget(target);s.state.put({id:'explorerLocation',value});return value;}),
    admitCloudflareInitialization:input=>commitBoundary(async s=>{
      const {accountId,target,idempotencyKey,sessionId,expectedRevision,expectedSetupId,reuseApprovalOnly}=input;
      const saved=await loadState(s);boundary(s,saved);
      if(saved.product.revision!==expectedRevision)fail('REVISION_CONFLICT');
      const pointerId='setup:initialization:'+accountId;
      const pointer=(await request(s.state.get(pointerId)))?.value;
      const oldId=pointer&&'setup:'+accountId+':'+pointer.idempotencyKey;
      const prior=oldId&&(await request(s.state.get(oldId)))?.value;
      if(expectedSetupId&&pointer?.idempotencyKey!==expectedSetupId)fail('DESTINATIONS_CHANGED_DURING_SETUP');
      const approvalId='setup:approval:'+accountId;
      const approval=(await request(s.state.get(approvalId)))?.value;
      if(reuseApprovalOnly&&(approval?.accountId!==accountId||approval.approved!==true))fail('SETUP_APPROVAL_RECORD_MISSING');
      if(!reuseApprovalOnly&&(!approval?.privateRedown||approval.accountId!==accountId||approval.approved!==true))
        s.state.put({id:approvalId,value:{accountId,approved:true,privateRedown:true}});
      if(prior?.initialDefault&&!prior.result){
        if(prior.accountId!==accountId||targetKey(prior.target)!==targetKey(target))fail('DESTINATIONS_CHANGED_DURING_SETUP');
        if(reuseApprovalOnly&&prior.sessionId&&prior.sessionId!==sessionId)fail('AUTHORIZATION_REVOKED');
        s.state.put({id:oldId,value:{...prior,sessionId}});
        return pointer;
      }
      if(prior&&!prior.result)fail('DESTINATIONS_CHANGED_DURING_SETUP');
      s.state.put({id:'setup:'+accountId+':'+idempotencyKey,value:{accountId,target,sessionId,stage:'approved',initialDefault:true}});
      s.state.put({id:pointerId,value:{idempotencyKey}});
      return {idempotencyKey};
    }),
    readSetupOperation:id=>transact('readonly',async s=>(await request(s.state.get('setup:'+id)))?.value??null),
    writeSetupOperation:(id,value)=>commitBoundary(async s=>{const saved=await loadState(s);boundary(s,saved);s.state.put({id:'setup:'+id,value});return value;}),
    read,inspect,evidence,readRecoveryCandidate,recoverProduct,inspectOperational,verifiedOperationalCandidate,commitOperational,finishOperational,verifyRecoveryHistory,getModeConfig,saveModeConfig,commitProduct,
    findRetry:async id=>{if(typeof indexedDB?.databases==='function'&&!(await indexedDB.databases()).some(d=>d.name===dbName))return null;return transact('readonly',async s=>(await request(s.state.get('retry:'+id)))?.value??null);},
    reserveOperation:(id,fingerprint)=>transact('readwrite',async s=>{const key='operation:'+id;if(await request(s.state.get(key)))return false;s.state.put({id:key,value:{fingerprint,at:clock(),state:'RESERVED_INSPECT_BEFORE_RETRY'}});return true;}),
    stageBackupRoot:handle=>transact('readwrite',async s=>{s.state.put({id:'backupRootCandidate',value:handle});return true;}),
    readBackupCandidate:()=>transact('readonly',async s=>(await request(s.state.get('backupRootCandidate')))?.value??null),
    readBackupRoot:async()=>{if(typeof indexedDB?.databases==='function'&&!(await indexedDB.databases()).some(d=>d.name===dbName))return null;return transact('readonly',async s=>(await request(s.state.get('backupRoot')))?.value??null);},
    attachRecoveryRoot:handle=>transact('readwrite',async s=>{const old=(await request(s.state.get('backupRoot')))?.value;if(old)throw error('PREVIOUS_BACKUP_REQUIRES_REVIEW');s.state.put({id:'backupRoot',value:handle});return true;}),
    setBackupRoot:handle=>commitBoundary(async s=>{const saved=await loadState(s);boundary(s,saved);s.state.put({id:'backupRoot',value:handle});return true;}),
    setDesiredGeneration:(g,o)=>generationChange(g,o),acknowledgeGeneration:(g,options)=>generationChange(g,{...options,acknowledge:true}),journal,exportEncrypted,restoreEncrypted,
    async close(){const pending=opening;if(pending){(await pending).close();if(opening===pending)opening=null;}}
  });
}
