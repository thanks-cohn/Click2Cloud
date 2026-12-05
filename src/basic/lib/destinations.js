import {fail, providerId} from './common.js';

export const generalCloud = 'general-cloud';
export const redownFolder = 'redown-folder';
export const basicDestinationKey = ({provider,accountId,rootId,location}) =>
  JSON.stringify([provider,accountId,rootId??null,...(location?[location]:[])]);
export const basicLocations = Object.freeze([generalCloud, redownFolder]);
export const basicLocationLabel = location => location === redownFolder ? 'ReDown Folder' : 'General Cloud';
const menuPreferencePrefix='redownRemoteBasicV1:menuDestination:';
const menuPreferenceKey = ({provider,accountId,rootId}) => menuPreferencePrefix+basicDestinationKey({provider,accountId,rootId});

export async function readBasicMenuLocation(storage, target) {
  if (!target) return redownFolder;
  const key = menuPreferenceKey(target);
  const location = (await storage.get(key))[key];
  return basicLocations.includes(location) ? location : redownFolder;
}

export async function writeBasicMenuLocation(storage, target, location) {
  await storage.set({[menuPreferenceKey(target)]: location});
}
const storageKey = provider => 'redownRemoteBasicV1:destination:' + provider;
export const basicDestinationKeys = ['google', 'dropbox', 'onedrive'].map(storageKey);
const readyForMs = 5 * 60_000;
const retryAfterMs = 30_000;

export function basicDestinationRecord(provider, identity, values) {
  const saved = values[storageKey(provider)]?.[JSON.stringify(identity)];
  return saved?.version === 1 ? saved : undefined;
}

const folderAccessCodes=new Set(['PROVIDER_AUTH_REVOKED','PROVIDER_PERMISSION','REAUTH_REQUIRED',
  'INSUFFICIENT_SCOPE','SCOPE_UNAUTHORIZED']);
export function screenshotFolderAccessCode(readiness) {
  if(readiness?.state==='ready')return;
  return [readiness?.accessFailure,readiness?.failureCode,readiness?.reason]
    .find(code=>typeof code==='string'&&(code.startsWith('AUTH_')||folderAccessCodes.has(code)));
}

export function resolveBasicDestination(provider, identity, requestedLocation, readiness) {
  const [accountId, rootId] = identity;
  const root = {provider, accountId, ...(rootId ? {rootId} : {})};
  if (!requestedLocation) return root;
  if (requestedLocation === redownFolder && readiness?.state === 'ready' &&
      typeof readiness.folder?.id === 'string' && readiness.folder.id) {
    return {...root, location:redownFolder, folderId:readiness.folder.id,
      ...(readiness.folder.path ? {folderPath:readiness.folder.path} : {}),
      ...(readiness.folder.driveId ? {driveId:readiness.folder.driveId} : {})};
  }
  return {...root, location:generalCloud, ...(requestedLocation === redownFolder
    ? {fallbackReason:readiness?.reason ?? 'REDOWN_FOLDER_PENDING'} : {})};
}

export function createBasicDestinations({storage, adapters, trustedStorage, now = Date.now}) {
  const preparing = new Map(), committing = new Map();

  async function read(provider, identity) {
    await trustedStorage?.();
    return basicDestinationRecord(provider, identity, await storage.get(storageKey(provider)));
  }

  function write(provider, identity, value) {
    const key = storageKey(provider);
    const previous = committing.get(provider) ?? Promise.resolve();
    const work = previous.catch(() => {}).then(async () => {
      const records = (await storage.get(key))[key];
      const identityKey = JSON.stringify(identity);
      const next = typeof value === 'function' ? value(records?.[identityKey]) : value;
      if (next) await storage.set({[key]:{...records, [identityKey]:{...next, version:1}}});
    });
    committing.set(provider, work);
    return work;
  }

  async function run(provider, grant, {force}) {
    const {identity, accessToken:token} = grant;
    const adapter = adapters[provider].folder;
    const prior = await read(provider, identity);
    if (!force && prior && now() - prior.checkedAt < (prior.state === 'ready' ? readyForMs : retryAfterMs))
      return prior;
    const signal = AbortSignal.timeout(12_000);
    const input = {identity, token, signal};
    let attempt = prior?.attempt;
    let dispatched = false, stage='discovery';
    // Store only bounded, sanitized diagnostic metadata for the Google graft.
    const diagnostic=(preparationStage,error)=>provider==='google'?{
      preparationStage,
      ...(error?{failureCode:/^[A-Z][A-Z0-9_]{1,79}$/.test(error.code??'')?error.code:
        signal.aborted?'REDOWN_FOLDER_TIMEOUT':'REDOWN_FOLDER_UNAVAILABLE',
        ...(Number.isInteger(error.httpStatus)&&error.httpStatus>=100&&error.httpStatus<=599?{httpStatus:error.httpStatus}:{})}:{})
    }:{};
    const check = () => {
      signal.throwIfAborted();
      if (!grant.isCurrent()) throw fail('AUTH_ACCOUNT_CHANGED','Folder authorization changed.');
    };
    const store = value => write(provider, identity, {...value, checkedAt:now()});

    try {
      check();
      let folder = await adapter.find({...input, known:prior?.folder, attempt});
      if (!folder) {
        if (attempt && !adapter.resumeCreate) {
          const pending = {...prior, state:'pending', reason:'REDOWN_FOLDER_CREATION_UNCERTAIN'};
          await store(pending);
          return pending;
        }
        stage='reserve-id';
        attempt ??= await adapter.reserve?.(input) ?? {};
        check();
        stage='persist-reservation';
        await store({state:'pending', attempt, reason:'REDOWN_FOLDER_CREATION_UNCERTAIN',...diagnostic(stage)});
        check();
        stage='create';
        dispatched = true;
        const created = await adapter.create({...input, attempt});
        stage='verify';
        folder = await adapter.find({...input, known:created, attempt});
        if (!folder || folder.id !== created.id)
          throw fail('REDOWN_FOLDER_UNVERIFIED','The new folder could not be verified.');
      }
      check();
      stage='persist-ready';
      const result = {state:'ready', folder, checkedAt:now(),...diagnostic('ready')};
      await store(result);
      return result;
    } catch (error) {
      // Writes after dispatch can have succeeded even when their reply or
      // subsequent metadata read was lost. Keep the original creation fence.
      const retain = attempt && (prior?.attempt || dispatched && !error.folderCreateRejected);
      const value = {state:retain ? 'pending' : 'unavailable',
        reason:retain ? 'REDOWN_FOLDER_CREATION_UNCERTAIN' : error.code ?? 'REDOWN_FOLDER_UNAVAILABLE',
        ...(screenshotFolderAccessCode({reason:error.code})?{accessFailure:error.code}:{}),
        ...(retain ? {attempt} : {}), ...(prior?.folder ? {folder:prior.folder} : {}),...diagnostic(stage,error)};
      await store(value);
      return value;
    }
  }

  function prepare(provider, grant, {force = false} = {}) {
    providerId(provider);
    if (!grant.identity?.[0] || provider !== 'google' && !grant.identity[1] || !adapters[provider]?.folder)
      return Promise.resolve(null);
    const key = JSON.stringify([provider, ...grant.identity]);
    if (preparing.has(key)) return preparing.get(key);
    const work = run(provider, grant, {force}).finally(() => preparing.delete(key));
    preparing.set(key, work);
    return work;
  }

  async function invalidate(provider, grant, folderId, reason) {
    await write(provider, grant.identity, prior => prior?.state === 'ready' && prior.folder.id === folderId
      ? {...prior,state:'unavailable',reason,checkedAt:0} : null);
    return prepare(provider, grant, {force:true});
  }

  return {read, prepare, invalidate};
}

// Read only the saved menu-selection namespace. Account tokens and the
// provider readiness cache have separate owners and do not enter a Manifest.
export function validBasicMenuLocation({provider,accountId,rootId,location}={}){
 return ['google','dropbox','onedrive'].includes(provider)&&typeof accountId==='string'&&
  accountId.length>0&&accountId.length<=256&&!/[\x00-\x1f\x7f]/.test(accountId)&&
  (rootId===undefined||typeof rootId==='string'&&rootId.length>0&&rootId.length<=256&&!/[\x00-\x1f\x7f]/.test(rootId))&&
  basicLocations.includes(location);
}
async function basicMenuLocationKeys(storage){
 const keys=(await storage.getKeys()).filter(key=>key.startsWith(menuPreferencePrefix)).sort();
 if(keys.length>256)throw Error('MANIFEST_BASIC_DESTINATION_LIMIT');
 return keys;
}
export async function readBasicMenuLocations(storage){
 const keys=await basicMenuLocationKeys(storage),values=await storage.get(keys),routes=[];
 for(const key of keys){
  try{
   const [provider,accountId,rootId]=JSON.parse(key.slice(menuPreferencePrefix.length));
   const route={provider,accountId,...(rootId==null?{}:{rootId}),location:values[key]};
   if(validBasicMenuLocation(route)&&menuPreferenceKey(route)===key)routes.push(route);
  }catch{}
 }
 return routes;
}
export async function replaceBasicMenuLocations(storage,routes){
 const keys=await basicMenuLocationKeys(storage);
 const entries=Object.fromEntries(routes.map(route=>[menuPreferenceKey(route),route.location]));
 if(Object.keys(entries).length)await storage.set(entries);
 const obsolete=keys.filter(key=>!Object.hasOwn(entries,key));
 if(obsolete.length)await storage.remove(obsolete);
}
