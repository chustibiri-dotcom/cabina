// Manda las canciones a escuchar a otro hilo. Si el navegador no lo tiene, se hace en la página.
export function createEar({ Worker = globalThis.Worker, url = new URL('./ear-worker.js', import.meta.url), patience = 5000 } = {}) {
  let worker = null, broken = !Worker, next = 0; const waiting = new Map();
  const here = async (song, want) => (await import('./hear.js')).hear(song, want);
  function start() { worker = new Worker(url, { type: 'module' }); worker.onmessage = ({ data: { id, out, error } }) => { const w = waiting.get(id); waiting.delete(id); if (error) w?.reject(new Error(error)); else w?.resolve(out); }; worker.onerror = (e) => { e.preventDefault?.(); broken = true; worker.terminate(); worker = null; for (const [id, w] of waiting) { waiting.delete(id); w.reject(new Error('El análisis se ha cortado. Prueba otra vez.')); } }; }
  /** Antes de confiarle una canción (se va con ella) se comprueba que contesta. */
  async function ready() { if (broken) return false; if (worker) return true; try { start(); await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('sin respuesta')), patience); waiting.set('hola', { resolve: () => { clearTimeout(timer); resolve(); }, reject: (e) => { clearTimeout(timer); reject(e); } }); worker.postMessage({ id: 'hola', song: { left: new Int16Array(64), right: new Int16Array(64), sr: 8000 }, want: {} }); }); return true; } catch { broken = true; worker?.terminate(); worker = null; waiting.clear(); return false; } }
  let greeting = null;
  return async (song, want) => { greeting ??= ready(); if (!await greeting || broken) return here(song, want); return new Promise((resolve, reject) => { const id = ++next; waiting.set(id, { resolve, reject }); worker.postMessage({ id, song, want }, [...new Set([song.left.buffer, song.right.buffer])]); }); };
}
