// Small presentation preferences share one serialized read/modify/write per key.
export function createLocalPreference(storage, key, normalize, serialize = value => value) {
  let value = normalize(), confirmed = false, revision = 0, writes = Promise.resolve();
  const listeners = new Set();
  function publish(raw) {
    const next = normalize(raw);
    if (confirmed && JSON.stringify(next) === JSON.stringify(value)) return;
    confirmed = true;
    value = next;
    for (const listener of listeners) {
      try { listener(value); } catch { /* A presentation failure cannot affect storage. */ }
    }
  }
  storage?.onChanged?.addListener?.((changes, area) => {
    if (area !== 'local' || !Object.hasOwn(changes,key)) return;
    revision++;
    publish(changes[key].newValue);
  });
  async function read() {
    const ticket = revision;
    const saved = await storage.local.get(key);
    if (!saved || typeof saved !== 'object') throw Error('PREFERENCE_READ_UNAVAILABLE');
    if (ticket === revision) publish(saved[key]);
    return value;
  }
  const ready = Promise.resolve().then(read).catch(() => {});
  function update(transform) {
    async function write() {
      const saved = await storage.local.get(key);
      const next = serialize(normalize(transform(normalize(saved[key]))));
      const ticket = revision;
      await storage.local.set({[key]:next});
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
