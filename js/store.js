// Lo que se guarda en el dispositivo: canciones y sonidos propios, sesiones grabadas (IndexedDB) y ajustes (localStorage).
const NAME = 'cabina', PREFIX = 'cabina.';

function open(database) {
  return new Promise((resolve, reject) => {
    const request = database.open(NAME, 1);
    request.onupgradeneeded = () => { const db = request.result; for (const name of ['songs', 'sounds']) db.createObjectStore(name, { keyPath: 'id' }); for (const name of ['audio', 'state']) db.createObjectStore(name); };
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
}

/** iOS a veces no contesta al abrir la base de datos: mejor un aviso que quedarse esperando. */
const within = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(reject, ms, new Error('sin respuesta')))]);
const explain = (error) => new Error(error?.name === 'QuotaExceededError' ? 'No queda sitio en el dispositivo para guardar más.' : 'El dispositivo no deja abrir lo que tenías guardado. Cierra la app y vuelve a abrirla.', { cause: error });
const found = () => { try { return globalThis.indexedDB; } catch { return undefined; } };

export async function openStore({ patience = 4000, database = found() } = {}) {
  let db = null, saved; if (!database) return memoryStore({ lost: false });
  /** Ejecuta una operación. iOS cierra la base de datos en segundo plano: si pasa, se abre otra vez. */
  async function run(name, mode, action, retry = true) {
    try {
      db ??= await within(open(database), patience);
      return await new Promise((resolve, reject) => { const tx = db.transaction(name, mode), request = action(tx.objectStore(name)); tx.oncomplete = () => resolve(request.result); tx.onabort = tx.onerror = () => reject(tx.error ?? request.error); });
    } catch (error) { if (!retry || error?.name === 'QuotaExceededError') throw explain(error); db = null; return run(name, mode, action, false); }
  }
  const read = (name, action) => run(name, 'readonly', action), write = (name, action) => run(name, 'readwrite', action);
  try {
    db = await within(open(database), patience); const [state, songs, sounds] = await within(Promise.all([read('state', (s) => s.get('app')), read('songs', (s) => s.getAll()), read('sounds', (s) => s.getAll())]), patience); saved = { state, songs, sounds };
  } catch (error) { return memoryStore({ lost: error?.name !== 'SecurityError' }); }
  return {
    persistent: true, lost: false, /** Lo que había guardado al abrir. */ saved,
    saveState: (state) => write('state', (s) => s.put(structuredClone(state), 'app')), put: (name, item) => write(name, (s) => s.put(item)), remove: (name, id) => write(name, (s) => s.delete(id)),
    putAudio: (id, audio) => write('audio', (s) => s.put(audio, id)), getAudio: (id) => read('audio', (s) => s.get(id)),
    /** Borra el audio que ya no usa nada. Se hace al abrir, para que «Deshacer» siempre funcione. */
    async sweep(ids) { const known = new Set(ids); for (const key of await read('audio', (s) => s.getAllKeys())) if (!known.has(key)) await write('audio', (s) => s.delete(key)); },
  };
}

/** Si no se puede guardar, la app funciona igual pero olvida al cerrarse. `lost`: había algo y no se ha podido leer. */
function memoryStore({ lost }) { const audio = new Map(), nothing = async () => {}; return { persistent: false, lost, saved: { state: undefined, songs: [], sounds: [] }, saveState: nothing, put: nothing, remove: nothing, putAudio: async (id, a) => { audio.set(id, a); }, getAudio: async (id) => audio.get(id), sweep: nothing }; }

/** Ajustes sencillos. La clave de Venice se queda aquí, en el dispositivo. */
export function openSettings(defaults, storage) {
  const values = { ...defaults }; try { storage ??= globalThis.localStorage; } catch { /* prohibido: los ajustes duran hasta cerrar */ }
  for (const key of Object.keys(defaults)) try { const saved = storage.getItem(PREFIX + key); if (saved !== null) values[key] = JSON.parse(saved); } catch { /* se queda el valor por defecto */ }
  return { get: (key) => values[key], set(key, value) { values[key] = value; try { storage.setItem(PREFIX + key, JSON.stringify(value)); return true; } catch { return false; } } };
}
