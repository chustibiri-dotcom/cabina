// Lo que se recuerda y no son canciones: puntos, botones, sesiones grabadas, retos hechos. Se guarda solo, un poco después de cada cambio.
export function createState({ store, wait = 400, onError = () => {} }) {
  const values = { ...(store.saved.state ?? {}) }; let timer = 0, dirty = false;
  async function flush() { clearTimeout(timer); if (!dirty) return; dirty = false; try { await store.saveState(values); } catch (error) { onError(error); } }
  return {
    get: (key, fallback) => values[key] ?? fallback, flush,
    set(key, value) { values[key] = value; dirty = true; clearTimeout(timer); timer = setTimeout(flush, wait); return value; },
  };
}
