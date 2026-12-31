// Lo que se hace con una canción recién abierta, antes de ponerla en el plato. Corre en otro hilo (ear-worker.js) para que la pantalla no se pare.
import { analyze, firstHit, gainFor, waveOf } from './analyze.js';

const SHIFT = 0.25; // segundos: si el principio no aparece donde se espera por más de esto, no es cosa del navegador

/** El principio de la canción, a un canal y sin números enteros. */
const opening = ({ left, right, sr }) => Float32Array.from({ length: Math.min(left.length, sr) }, (_, i) => (left[i] + right[i]) / 65536);

/** Cada navegador recorta o añade un poco de silencio al abrir un MP3. Aquí se deja como cuando se midió. */
function align(song, hit) {
  const late = Math.round((firstHit(opening(song), song.sr) - hit) * song.sr); if (Math.abs(late) < 8 || Math.abs(late) > SHIFT * song.sr) return song;
  const move = (x) => { const out = new Int16Array(Math.max(1, x.length - late)); if (late > 0) out.set(x.subarray(late)); else out.set(x, -late); return out; }, left = move(song.left); return { ...song, left, right: song.right === song.left ? left : move(song.right) };
}

/**
 * @param song { left, right, sr }, en enteros de 16 bits
 * @param want { hit } si ya se conoce, o { find: true, asked } para averiguar tempo, tono y partes
 */
export function hear(song, { hit = null, find = false, asked = null } = {}) {
  const ready = hit === null ? song : align(song, hit), found = find ? { ...analyze(ready, { asked }), hit: firstHit(opening(ready), ready.sr) } : null, gain = found?.gain ?? gainFor(ready); return { ...ready, gain, wave: waveOf(ready, gain), found };
}
