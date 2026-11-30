export const shortcutStorageKey = 'commandShortcutBindings';
const command = (commandId, label, defaultChord, extra = {}) => Object.freeze({
  commandId, label, defaultChord, category: 'File Explorer', context: 'explorer',
  shortcutEligible: true, ...extra
});
export const uiCommands = Object.freeze([
  command('explorer.resetPanelSplit', 'Cycle Explorer divider', 'Ctrl+Shift+F9', {effects: 'Local Explorer layout'}),
  command('explorer.focusSearch', 'Focus filename Search', 'Ctrl+Shift+F7', {effects: 'Local focus', requires: 'activeDirectory'})
]);
export const apiShortcutMetadata = Object.freeze({
  refreshExplorer: command('file.refreshExplorer', 'Refresh current folder', null, {
    requires: 'activeDirectory', parameterBindings: {source: 'currentAuthorizedFolder'},
    effects: 'Read the current folder from the provider'
  })
});
export function listCommands(tools) {
  return [
    ...uiCommands.map(item => ({...item, kind: 'ui'})),
    ...tools.filter(tool => tool.command?.shortcutEligible).map(tool => ({
      ...tool.command, kind: 'api', method: tool.name, permission: tool.scope
    }))
  ];
}

const modifiers = ['Ctrl', 'Alt', 'Shift', 'Meta'];
const reserved = new Set([
  'Ctrl+Shift+A','Ctrl+Shift+B','Ctrl+Shift+C','Ctrl+Shift+D','Ctrl+Shift+I','Ctrl+Shift+J',
  'Ctrl+Shift+L','Ctrl+Shift+M','Ctrl+Shift+N','Ctrl+Shift+O','Ctrl+Shift+P','Ctrl+Shift+Q',
  'Ctrl+Shift+R','Ctrl+Shift+S','Ctrl+Shift+T','Ctrl+Shift+U','Ctrl+Shift+V','Ctrl+Shift+W',
  'Ctrl+Shift+Y','Ctrl+Shift+Delete','Ctrl+Shift+F5','Ctrl+Shift+F6'
]);
export function normalizeChord(value) {
  if (typeof value !== 'string') return null;
  const parts = value.split('+').map(part => part.trim());
  const key = parts.pop()?.toUpperCase();
  const names = parts.map(part => modifiers.find(name => name.toLowerCase() === part.toLowerCase() ||
    (name === 'Ctrl' && part.toLowerCase() === 'control')));
  if (names.includes(undefined) || new Set(names).size !== names.length || names.includes('Meta')) return null;
  const combination = modifiers.filter(name => names.includes(name)).join('+');
  // Ctrl+Alt may be AltGr. Alt-only and OS-managed Meta chords also overlap platform shortcuts.
  if (!['Ctrl+Shift', 'Alt+Shift'].includes(combination) || !/^(?:[A-Z0-9]|F(?:[1-9]|1[0-2]))$/.test(key)) return null;
  if (combination === 'Alt+Shift' && !/^[A-Z]$/.test(key)) return null;
  const chord = combination + '+' + key;
  return reserved.has(chord) ? null : chord;
}
export function eventChord(event) {
  if (event.isComposing || event.getModifierState?.('AltGraph')) return null;
  const keys = [event.ctrlKey, event.altKey, event.shiftKey, event.metaKey];
  return normalizeChord([...modifiers.filter((_, index) => keys[index]), event.key].join('+'));
}
export function defaultBindings(commands) {
  return Object.fromEntries(commands.map(item => [item.commandId, item.defaultChord]));
}
export function shortcutConflict(left, right) {
  if (left.context && right.context && left.context!==right.context) return false;
  if (left.context==='website' && left.website?.value && right.website?.value) {
    const a=left.website,b=right.website;
    if(a.value!==b.value&&!(a.kind==='domain'&&b.value.endsWith('.'+a.value))&&
      !(b.kind==='domain'&&a.value.endsWith('.'+b.value)))return false;
  }
  return !(left.action==='screenshot'&&right.action==='screenshot'&&left.trigger===right.trigger&&left.source===right.source);
}
export function shortcutRecord(record) {
  if (![1,2].includes(record?.version) || !record.overrides || typeof record.overrides!=='object'||Array.isArray(record.overrides))
    return {version:2,revision:0,overrides:{},requestedChrome:{},dormantLocal:{}};
  return {version:2,revision:record.version===2&&Number.isSafeInteger(record.revision)?record.revision:0,
    overrides:{...record.overrides},requestedChrome:{...record.requestedChrome},dormantLocal:{...record.dormantLocal}};
}
export function resolveShortcutState(commands, source) {
  const {overrides,requestedChrome,revision,dormantLocal}=shortcutRecord(source);
  const bindings=defaultBindings(commands), inactive={};
  const occupied=[];
  const ordered=[...commands.filter(item=>!Object.hasOwn(overrides,item.commandId)),
    ...commands.filter(item=>Object.hasOwn(overrides,item.commandId))];
  for (const item of ordered) {
    const {commandId}=item;
    const requested=Object.hasOwn(overrides,commandId)?overrides[commandId]:item.defaultChord;
    const chord=normalizeChord(requested);
    const conflict=chord&&occupied.find(prior=>prior.chord===chord&&shortcutConflict(item,prior));
    if (requested!==null&&(!chord||conflict)) {
      inactive[commandId]={requested,reason:conflict?'SHORTCUT_COLLISION':'SHORTCUT_INVALID_OR_RESERVED',
        ...(conflict?{conflict:conflict.commandId}:{})};
      const fallback=item.defaultChord;
      bindings[commandId]=fallback&&!occupied.some(prior=>prior.chord===fallback&&shortcutConflict(item,prior))?fallback:null;
    } else bindings[commandId]=chord;
    if(bindings[commandId])occupied.push({...item,chord:bindings[commandId]});
  }
  for (const [id,requested] of Object.entries(overrides))
    if(!Object.hasOwn(bindings,id))inactive[id]={requested,reason:'SHORTCUT_COMMAND_UNKNOWN'};
  for(const [id,binding] of Object.entries(dormantLocal))inactive[id]={requested:binding.requested,reason:
    commands.some(item=>item.commandId===id)?'SHORTCUT_INACTIVE':'SHORTCUT_COMMAND_UNKNOWN'};
  return {bindings,inactive,revision,requestedChrome};
}
export const resolveBindings=(commands,record)=>resolveShortcutState(commands,record).bindings;

export function createShortcutStore(storage, commands) {
  let tail = Promise.resolve();
  const defaults = defaultBindings(commands);
  const readRecord=async()=>shortcutRecord((await storage.get(shortcutStorageKey))[shortcutStorageKey]);
  const details=async()=>resolveShortcutState(commands,await readRecord());
  const read=async()=> (await details()).bindings;
  function transact(work) {
    const next = tail.then(work);
    tail = next.catch(() => {});
    return next;
  }
  function reject(code) { throw Object.assign(Error(code), {code}); }
  return Object.freeze({
    read, readRecord, details, transact,
    commands,
    set(commandId, value) {
      return transact(async () => {
        const state=await readRecord(), {bindings}=resolveShortcutState(commands,state);
        if (!Object.hasOwn(defaults, commandId)) reject('SHORTCUT_COMMAND_UNKNOWN');
        const chord = normalizeChord(value);
        if (value !== null && !chord) reject('SHORTCUT_INVALID_OR_RESERVED');
        const selected=commands.find(item=>item.commandId===commandId);
        if (chord && commands.some(item=>item.commandId!==commandId&&bindings[item.commandId]===chord&&shortcutConflict(selected,item)))
          reject('SHORTCUT_COLLISION');
        const overrides={...state.overrides},dormantLocal={...state.dormantLocal};
        delete dormantLocal[commandId];
        if(defaults[commandId]===chord)delete overrides[commandId];
        else overrides[commandId]=chord;
        await storage.set({[shortcutStorageKey]:{...state,revision:state.revision+1,overrides,dormantLocal}});
        return {...bindings,[commandId]:chord};
      });
    },
    reset: () => transact(async()=>{
      const state=await readRecord();
      await storage.set({[shortcutStorageKey]:{...state,revision:state.revision+1,overrides:{},dormantLocal:{}}});
      return defaults;
    })
  });
}
