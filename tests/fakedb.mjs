// Lo justo de IndexedDB para probar sin navegador.
export function fakeDatabase() {
  const stores = new Map(), db = { full: false, silent: false, broken: false, breakNext() { db.broken = true; } };
  const later = (fn) => setTimeout(fn, 0), done = (request, result) => { request.result = result; };
  db.open = () => {
    const request = {}; if (db.silent) return request;
    later(() => {
      const fresh = !stores.size, paths = new Map();
      request.result = {
        createObjectStore: (name, options) => { stores.set(name, new Map()); paths.set(name, options?.keyPath); stores.get(name).path = options?.keyPath; },
        transaction(name) {
          if (db.broken) { db.broken = false; throw Object.assign(new Error('cerrada'), { name: 'InvalidStateError' }); }
          const tx = {}, data = stores.get(name), act = (fn) => { const r = {}; if (db.full) { tx.error = Object.assign(new Error('lleno'), { name: 'QuotaExceededError' }); later(() => tx.onabort()); return r; } done(r, fn()); later(() => tx.oncomplete()); return r; };
          tx.objectStore = () => ({ get: (k) => act(() => data.get(k)), getAll: () => act(() => [...data.values()]), getAllKeys: () => act(() => [...data.keys()]), put: (v, k) => act(() => { const key = data.path ? v[data.path] : k; data.set(key, structuredClone(v)); return key; }), delete: (k) => act(() => { data.delete(k); }) }); return tx;
        },
      };
      if (fresh) request.onupgradeneeded(); request.onsuccess();
    }); return request;
  };
  return db;
}
