// Small presentation preferences share one serialized read/modify/write per key.
export function createLocalPreference(storage, key, normalize, serialize = value => value, {validateStored,verifyWrite=false}={}) {
  let value = normalize(), confirmed = false, revision = 0, reads = 0, writes = Promise.resolve();
  const listeners = new Set();
  function notify() {
    for (const listener of listeners) {
      try { listener(value); } catch { /* A presentation failure cannot affect storage. */ }
    }
  }
  function unconfirm() {
    if(!confirmed)return;
    confirmed=false;notify();
  }
  function publish(raw) {
    validateStored?.(raw);
    const next = normalize(raw);
    if (confirmed && JSON.stringify(next) === JSON.stringify(value)) return;
    confirmed = true;
    value = next;
    notify();
  }
  storage?.onChanged?.addListener?.((changes, area) => {
    if (area !== 'local' || !Object.hasOwn(changes,key)) return;
    revision++;
    try{publish(changes[key].newValue);}catch{unconfirm();}
  });
  async function read() {
    const ticket=revision,sequence=++reads;
    const isCurrent=()=>ticket===revision&&sequence===reads;
    try{
      const saved=await storage.local.get(key);
      if(!saved||typeof saved!=='object'||Array.isArray(saved))throw Error('PREFERENCE_READ_UNAVAILABLE');
      validateStored?.(saved[key]);
      if(isCurrent())publish(saved[key]);
      return value;
    }catch(error){
      if(validateStored&&isCurrent())unconfirm();
      throw error;
    }
  }
  const ready = Promise.resolve().then(read).catch(() => {});
  function update(transform) {
    async function write() {
      const saved = await storage.local.get(key);
      if(!saved||typeof saved!=='object'||Array.isArray(saved))throw Error('PREFERENCE_READ_UNAVAILABLE');
      validateStored?.(saved[key]);
      const next = serialize(normalize(transform(normalize(saved[key]))));
      const ticket = revision;
      await storage.local.set({[key]:next});
      if(verifyWrite){
        const committed=await read();
        if(!confirmed||JSON.stringify(committed)!==JSON.stringify(normalize(next)))throw Error('PREFERENCE_WRITE_UNCONFIRMED');
        return committed;
      }
      if (ticket === revision) { revision++; publish(next); }
      return value;
    }
    writes = writes.catch(() => {}).then(() => {
      const locks = globalThis.navigator?.locks;
      return locks ? locks.request(key,write) : write();
    });
    return writes;
  }
  return {ready,read,update,get confirmed(){return confirmed;},get value(){return value;},subscribe(listener){
    listeners.add(listener);
    return () => listeners.delete(listener);
  }};
}
