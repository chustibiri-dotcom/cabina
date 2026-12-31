// Canciones de mentira para probar los platos.
export const SR = 48000;
const whole = (n, f) => Int16Array.from({ length: n }, (_, i) => Math.round(f(i)));

/** Una canción que dice por dónde va: el canal izquierdo es la muestra dentro de su bloque y el derecho, el bloque. */
export const RULER = 16384;
export const ruler = (seconds, { sr = SR, bpm = 120, from = 0 } = {}) => ({ left: whole(seconds * sr, (i) => i % RULER), right: whole(seconds * sr, (i) => Math.floor(i / RULER)), sr, bpm, from });
/** De lo que sale por los altavoces a la muestra que se estaba leyendo. */
export const placeOf = (l, r) => Math.round(r * 32768) * RULER + l * 32768;

export const tone = (seconds, { sr = SR, hz = 220, level = 0.5, bpm = 120, from = 0 } = {}) => { const x = whole(seconds * sr, (i) => Math.sin(2 * Math.PI * hz * i / sr) * level * 32767); return { left: x, right: x, sr, bpm, from }; };
/** Un golpe seco en cada tiempo. */
export const clicks = (seconds, { sr = SR, bpm = 120, from = 0 } = {}) => { const x = new Int16Array(seconds * sr); for (let b = 0; from + b * 60 / bpm < seconds; b++) { const at = Math.round((from + b * 60 / bpm) * sr); for (let i = 0; i < 400 && at + i < x.length; i++) x[at + i] = 26000 * Math.exp(-i / 60) * Math.cos(i / 6); } return { left: x, right: x, sr, bpm, from }; };

/** Toca un plato (o lo que tenga `render`) en trozos de 128, como el navegador. `each(segundos)`: lo que se hace entre trozo y trozo. */
export function play(unit, seconds, each) {
  const n = Math.round(seconds * SR), L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i += 128) { each?.(i / SR, i); const size = Math.min(128, n - i); unit.render(L.subarray(i, i + size), R.subarray(i, i + size), size); }
  return [L, R];
}
export const rms = (x, from = 0, to = x.length) => { let s = 0; for (let i = from; i < to; i++) s += x[i] ** 2; return Math.sqrt(s / Math.max(1, to - from)); };
export const peak = (x, from = 0, to = x.length) => { let p = 0; for (let i = from; i < to; i++) p = Math.max(p, Math.abs(x[i])); return p; };
/** El mayor salto entre dos muestras seguidas: un chasquido se nota aquí. */
export const jump = (x, from = 1, to = x.length) => { let p = 0; for (let i = Math.max(1, from); i < to; i++) p = Math.max(p, Math.abs(x[i] - x[i - 1])); return p; };
export const db = (x) => 20 * Math.log10(x || 1e-9);
