// Pasa a MP3 lo que llega sin comprimir, en otro hilo: diez veces menos sitio en el dispositivo.
const PIECE = 1 << 17;

/** @param song { left, right, sr }, en enteros de 16 bits @returns {Promise<{ bytes: ArrayBuffer, mime: string }>} */
export async function shrink({ left, right, sr }, { Worker = globalThis.Worker, url = new URL('./press-worker.js', import.meta.url), patience = 4000 } = {}) {
  const pieces = function* () { for (let i = 0; i < left.length; i += PIECE) yield [left.slice(i, i + PIECE), right.slice(i, i + PIECE)]; }; let worker = null;
  try {
    worker = new Worker(url, { type: 'module' }); const answer = (ms) => new Promise((resolve, reject) => { const timer = ms && setTimeout(() => reject(new Error('sin respuesta')), ms); worker.onmessage = ({ data }) => { clearTimeout(timer); resolve(data); }; worker.onerror = (e) => { e.preventDefault?.(); reject(new Error('sin hilo')); }; });
    const ready = answer(patience); worker.postMessage({ sr }); await ready; for (const data of pieces()) worker.postMessage({ data }, data.map((x) => x.buffer)); const last = answer(); worker.postMessage({ end: true }); return { bytes: (await last).bytes, mime: 'audio/mpeg' };
  } catch { const { encodeMp3 } = await import('./mp3.js'); return { bytes: await encodeMp3([...pieces()], sr), mime: 'audio/mpeg' }; } finally { worker?.terminate(); }
}
