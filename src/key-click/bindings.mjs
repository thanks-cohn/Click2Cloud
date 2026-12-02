import {ordinaryPage,screenshotTarget,websiteCondition} from '../screenshot/rules.mjs';

export const pointerStorageKey = 'commandPointerBindingsV1';
export const pointerChannel = 'redown-key-click';
export const pointerGestures = Object.freeze([
  Object.freeze({id:'Alt+Click',label:'Alt + Click'}),
  Object.freeze({id:'Ctrl+Shift+Click',label:'Ctrl + Shift + Click'})
]);
const limit = 64;
export function pointerError(code) { throw Object.assign(Error(code),{code}); }

export function pointerSite(value, subdomains) {
  if (typeof value !== 'string' || value.length > 2048 || typeof subdomains !== 'boolean')
    pointerError('POINTER_SITE_INVALID');
  const input = value.trim(), kind = subdomains ? 'domain' : 'host';
  try {
    const host = input.includes('://') ? ordinaryPage(input)?.hostname : input;
    const normalized=websiteCondition({kind,value:host}).value;
    if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)*$/.test(normalized)) pointerError('POINTER_SITE_INVALID');
    return normalized;
  } catch { pointerError('POINTER_SITE_INVALID'); }
}

function binding(row) {
  if (!/^[a-f0-9-]{36}$/.test(row?.id ?? '') || !pointerGestures.some(item=>item.id===row.trigger) ||
      typeof row.enabled !== 'boolean') pointerError('POINTER_BINDING_INVALID');
  return {id:row.id,trigger:row.trigger,host:pointerSite(row.host,row.subdomains),subdomains:row.subdomains,
    enabled:row.enabled,target:screenshotTarget(row.target)};
}

function validateBindings(bindings) {
  const ids=new Set(),enabled=new Set();
  if (!Array.isArray(bindings) || bindings.length > limit) pointerError('POINTER_BINDING_LIMIT');
  for (const row of bindings) {
    if (ids.has(row.id)) pointerError('POINTER_BINDING_INVALID');
    ids.add(row.id);
    const key=JSON.stringify([row.trigger,row.host,row.subdomains]);
    if (!row.enabled) continue;
    if (enabled.has(key)) pointerError('POINTER_BINDING_CONFLICT');
    enabled.add(key);
  }
  return bindings;
}

export function readPointerRecord(value) {
  if (value === undefined) return {version:1,revision:0,bindings:[]};
  if (value?.version !== 1 || !Number.isSafeInteger(value.revision) || value.revision < 0 ||
      !Array.isArray(value.bindings) || value.bindings.length > limit) pointerError('POINTER_STORAGE_INCOMPATIBLE');
  try {
    return {version:1,revision:value.revision,bindings:validateBindings(value.bindings.map(binding))};
  } catch { pointerError('POINTER_STORAGE_INCOMPATIBLE'); }
}

export async function changePointerRecord(record, change, authorize) {
  if (record.revision !== change.expectedRevision || record.revision === Number.MAX_SAFE_INTEGER)
    pointerError('POINTER_BINDINGS_CHANGED');
  const old = record.bindings.find(row=>row.id===change.id);
  if (change.id !== undefined && !old) pointerError('POINTER_BINDING_NOT_FOUND');
  if ((change.binding === undefined) === (change.remove !== true) || change.remove===true&&!old)
    pointerError('POINTER_BINDING_INVALID');
  const row = change.remove === true ? null : binding({...change.binding,id:old?.id??crypto.randomUUID()});
  const bindings = record.bindings.filter(item=>item!==old);
  if (row) bindings.splice(old ? record.bindings.indexOf(old) : bindings.length,0,row);
  validateBindings(bindings);
  await authorize(row,old);
  return {version:1,revision:record.revision+1,bindings};
}

export function effectivePointer(bindings, host, trigger) {
  let rank = 0, selected;
  for (const row of bindings) {
    if (!row.enabled || row.trigger !== trigger) continue;
    const priority = !row.subdomains ? (row.host===host ? Infinity : 0) :
      (row.host===host || host.endsWith('.'+row.host) ? row.host.length : 0);
    if (!priority || priority < rank) continue;
    selected = priority===rank ? undefined : row;
    rank = priority;
  }
  return selected;
}
