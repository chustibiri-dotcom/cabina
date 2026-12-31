// La voz grabada: se recorta, se limpia y se le pone un efecto. Lo que sale es un sonido de una vez, con su cola, para un botón.
import { Echo, Room } from './fx.js';
import { findBounds, loudness } from './pcm.js';

export const VOICE_EFFECTS = [['normal', 'Normal'], ['eco', 'Eco'], ['estadio', 'Estadio'], ['robot', 'Robot'], ['grave', 'Grave'], ['aguda', 'Aguda'], ['coro', 'Coro'], ['radio', 'Radio']];
const SILENCE = -56; // LUFS: por debajo no hay voz, solo ruido de la habitación
const TAU = 2 * Math.PI, hz = (midi) => 440 * 2 ** ((midi - 69) / 12), topOf = (x) => { let top = 0; for (const v of x) { const a = v < 0 ? -v : v; if (a > top) top = a; } return top; };

/** Un filtro de los de siempre, sobre el propio sonido. */
function filter(x, kind, freq, q, sr) {
  const w = TAU * Math.min(freq, sr * 0.48) / sr, cos = Math.cos(w), alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha, [b0, b1, b2] = (kind === 'low' ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2] : kind === 'high' ? [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2] : [alpha, 0, -alpha]).map((v) => v / a0), a1 = -2 * cos / a0, a2 = (1 - alpha) / a0; let z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; } return x;
}
const scale = (x, gain) => { for (let i = 0; i < x.length; i++) x[i] *= gain; return x; }, even = (x, sr, to = -18) => scale(x, 10 ** ((to - loudness([x], sr)) / 20));

/** Tono de la voz cada 10 ms (YIN). 0 donde no hay nota: consonantes, respiraciones, silencios. */
export function trackPitch(x, sr) {
  const step = Math.max(1, Math.floor(sr / 15000)), rate = sr / step, n = Math.floor(x.length / step), y = new Float32Array(n), hop = 0.01;
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < step; k++) s += x[i * step + k]; y[i] = s / step; }
  let top = 0; for (const v of y) top = Math.max(top, Math.abs(v));
  const max = Math.floor(rate / 65), min = Math.floor(rate / 800), window = Math.floor(rate * 0.024), count = Math.max(1, Math.floor(x.length / sr / hop)), at = new Float32Array(count), faint = new Uint8Array(count), d = new Float32Array(max + 2);
  for (let f = 0; f < count; f++) {
    const start = Math.round(f * hop * rate) - ((window + max) >> 1); let energy = 0;
    if (start < 0 || start + window + max + 1 >= n) continue;
    for (let i = 0; i < window; i++) energy += y[start + i] ** 2;
    if (Math.sqrt(energy / window) < top * 0.015) continue;
    let sum = 0, found = 0, least = min; d[0] = 1;
    for (let lag = 1; lag <= max + 1; lag++) { let s = 0; for (let i = 0; i < window; i++) { const v = y[start + i] - y[start + i + lag]; s += v * v; } sum += s; d[lag] = sum > 0 ? s * lag / sum : 1; }
    for (let lag = min; lag <= max; lag++) if (d[lag] < 0.16) { while (lag < max && d[lag + 1] < d[lag]) lag++; found = lag; break; }
    if (!found) { for (let lag = min; lag <= max; lag++) if (d[lag] < d[least]) least = lag; if (d[least] > 0.42) continue; found = min; while (d[found] > d[least] + 0.07 || d[found + 1] < d[found]) found++; faint[f] = 1; } // la primera vibración, no la segunda
    const a = d[found - 1], b = d[found], c = d[found + 1], bend = a - 2 * b + c; at[f] = rate / (found + (bend > 0 ? 0.5 * (a - c) / bend : 0));
  }
  // Lo dudoso solo vale si continúa una nota segura, por delante o por detrás.
  const follows = (f, g) => { if (faint[f] && at[f] && at[g] && !faint[g] && Math.abs(Math.log2(at[f] / at[g])) < 0.12) faint[f] = 0; };
  for (let f = 1; f < count; f++) follows(f, f - 1);
  for (let f = count - 2; f >= 0; f--) follows(f, f + 1);
  for (let f = 0; f < count; f++) if (faint[f]) at[f] = 0;
  // Se quitan los saltos de una sola medida.
  for (let f = 1; f < count - 1; f++) { const a = at[f - 1], c = at[f + 1]; if (a && c && Math.abs(Math.log2(a / c)) < 0.1 && (!at[f] || Math.abs(Math.log2(at[f] / a)) > 0.3)) at[f] = Math.sqrt(a * c); else if (at[f] && !a && !c) at[f] = 0; }
  return { hop, at };
}

/** Un pulso de la voz por cada vibración de las cuerdas vocales; donde no hay nota, uno cada 8 ms. */
function pulsesOf(x, sr, track) {
  const n = x.length, low = new Float32Array(n), k = 1 - Math.exp(-TAU * 900 / sr); let a = 0, b = 0, up = 0, down = 0;
  for (let i = 0; i < n; i++) { a += k * (x[i] - a); b += k * (a - b); low[i] = b; up = Math.max(up, b); down = Math.max(down, -b); }
  const sign = up >= down ? 1 : -1, marks = [];
  for (let pos = 0; pos < n;) {
    const f = track.at[Math.min(track.at.length - 1, Math.round(pos / sr / track.hop))];
    if (!f) { marks.push({ pos: Math.round(pos), size: 0.008 * sr, voiced: false }); pos += 0.008 * sr; continue; }
    const size = sr / f, last = marks.at(-1); let from = pos, to = pos + size;
    if (last?.voiced) { from = last.pos + 0.8 * size; to = last.pos + 1.2 * size; }
    let best = Math.round(from); for (let i = Math.round(from); i < Math.min(n, to); i++) if (low[i] * sign > low[best] * sign) best = i;
    marks.push({ pos: best, size, voiced: true }); pos = best + 0.8 * size;
  }
  return marks;
}

/** Cambia el tono sin cambiar la duración. `target(segundo, tono)` da el tono deseado; `body` agranda (<1) o achica (>1) la garganta. */
function bend(x, sr, track, marks, target, body = 1) {
  const n = x.length, out = new Float32Array(n), weight = new Float32Array(n);
  for (let t = marks[0].pos, i = 0; t < n;) {
    while (i < marks.length - 1 && Math.abs(marks[i + 1].pos - t) <= Math.abs(marks[i].pos - t)) i++;
    const mark = marks[i], shape = mark.voiced ? body : 1, half = mark.size / shape, centre = Math.round(t);
    for (let k = -Math.floor(half); k <= half; k++) {
      const to = centre + k, from = mark.pos + k * shape, j = Math.floor(from); if (to < 0 || to >= n || j < 0 || j >= n - 1) continue;
      const w = 0.5 + 0.5 * Math.cos(Math.PI * k / half); out[to] += w * (x[j] + (from - j) * (x[j + 1] - x[j])); weight[to] += w;
    }
    t += mark.voiced ? Math.max(20, sr / target(t / sr, sr / mark.size)) : mark.size;
  }
  for (let i = 0; i < n; i++) if (weight[i] > 0.25) out[i] /= weight[i];
  return out;
}

/** Quita el retumbe y el ruido entre palabras, acerca lo flojo a lo fuerte y le da un poco de brillo para que se entienda sobre la música. */
function clean(x, sr) {
  const v = even(filter(x.slice(), 'high', 90, 0.7, sr), sr), floor = topOf(v) * 0.02, rise = 1 - Math.exp(-1 / (0.002 * sr)), fall = 1 - Math.exp(-1 / (0.09 * sr)), grab = 1 - Math.exp(-1 / (0.006 * sr)), free = 1 - Math.exp(-1 / (0.14 * sr)); let env = 0, held = 0, gate = 0;
  for (let i = 0; i < v.length; i++) { const a = Math.abs(v[i]); env += (a > env ? rise : fall) * (a - env); const open = Math.min(1, (env / floor) ** 1.6); gate += (open > gate ? 0.004 : 0.0006) * (open - gate); held += (a > held ? grab : free) * (a - held); v[i] *= gate * (held > 0.1 ? (held / 0.1) ** -0.62 : 1); }
  const air = filter(v.slice(), 'high', 3800, 0.7, sr); for (let i = 0; i < v.length; i++) v[i] += 0.4 * air[i]; return even(v, sr);
}

const late = (x, frames) => { const y = new Float32Array(x.length); y.set(x.subarray(0, x.length - Math.round(frames)), Math.round(frames)); return y; };
/** Junta voces en estéreo: [sonido, volumen, lado]. */
const blend = (n, ...parts) => { const out = [new Float32Array(n), new Float32Array(n)]; for (const [x, gain, pan = 0] of parts) { const l = gain * Math.min(1, 1 - pan), r = gain * Math.min(1, 1 + pan); for (let i = 0; i < n; i++) { out[0][i] += x[i] * l; out[1][i] += x[i] * r; } } return out; };

/** El habla de un robot: la voz da la forma y un acorde fijo pone el sonido. */
function vocoder(x, sr) {
  const n = x.length, carrier = new Float32Array(n), notes = [45, 57, 60, 64].flatMap((m) => [hz(m), hz(m) * 1.006]), phases = new Float64Array(notes.length), out = new Float32Array(n), BANDS = 20, smooth = 1 - Math.exp(-1 / (0.007 * sr)); let seed = 5;
  for (let i = 0; i < n; i++) { let v = 0; for (let k = 0; k < notes.length; k++) { phases[k] += notes[k] / sr; phases[k] -= Math.floor(phases[k]); v += (phases[k] * 2 - 1) * 0.12; } seed = seed * 16807 % 2147483647; carrier[i] = v + (seed / 2147483647 - 0.5) * 0.14; }
  for (let b = 0; b < BANDS; b++) {
    const f = 120 * (7600 / 120) ** (b / (BANDS - 1)), v = x.slice(), t = carrier.slice(), lift = 1 + 1.6 * b / BANDS; for (const y of [v, t]) for (let k = 0; k < 2; k++) filter(y, 'band', f, 4.2, sr);
    let env = 0; for (let i = 0; i < n; i++) { env += smooth * (Math.abs(v[i]) - env); out[i] += t[i] * env * lift; }
  } return scale(out, 0.5 / (topOf(out) || 1));
}

/** Suma un eco o una sala de los de la mesa. */
function through(unit, [L, R], amount) { const n = L.length, wet = [new Float32Array(n), new Float32Array(n)], size = 256; for (let i = 0; i < n; i += size) { const part = (x) => x.subarray(i, Math.min(n, i + size)); unit.process(part(L), part(R), part(wet[0]), part(wet[1]), Math.min(size, n - i)); } return [L, R].map((x, c) => x.map((v, i) => v + wet[c][i] * amount)); }
const echo = (out, sr, seconds, amount) => { const unit = new Echo(sr); unit.start(seconds); return through(unit, out, amount); }, room = (out, sr, amount) => { const unit = new Room(sr); unit.on = true; return through(unit, out, amount); };

/** Segundos que siguen sonando al callarse y qué se hace con la voz. */
const EFFECTS = {
  normal: [0.15, ({ x, n }) => blend(n, [x, 1])],
  eco: [2.2, ({ x, n, sr }) => echo(blend(n, [x, 1]), sr, 0.28, 0.62)],
  estadio: [2.6, ({ x, n, sr }) => room(echo(blend(n, [x, 1]), sr, 0.19, 0.22), sr, 0.55)],
  robot: [0.4, ({ x, n, sr }) => { const y = vocoder(x, sr); return blend(n, [y, 1], [late(y, 0.011 * sr), 0.5, -0.8], [late(y, 0.017 * sr), 0.5, 0.8]); }],
  grave: [0.3, ({ n, turned }) => blend(n, [turned(-7, 0.8), 1])],
  aguda: [0.3, ({ n, turned }) => blend(n, [turned(7, 1.25), 1])],
  coro: [0.9, ({ x, n, sr, turned }) => room(blend(n, [x, 0.8], [late(turned(0.13, 1.03), 0.019 * sr), 0.55, -0.8], [late(turned(-0.14, 0.97), 0.027 * sr), 0.55, 0.8], [late(turned(-12, 0.92), 0.012 * sr), 0.4, 0.3]), sr, 0.1)],
  radio: [0.2, ({ x, n, sr }) => { const y = scale(filter(filter(filter(x.slice(), 'high', 520, 0.9, sr), 'high', 420, 0.7, sr), 'low', 2900, 0.9, sr), 1), top = topOf(y) || 1, hold = sr / 11000; let at = 0, held = 0; for (let i = 0; i < n; i++) { if (i >= at) { held = Math.round(Math.tanh(y[i] / top * 1.8) * 256) / 256; at += hold; } y[i] = held; } return blend(n, [filter(y, 'low', 3400, 0.7, sr), 0.6]); }],
};

/** Una toma recién grabada, lista para un botón: { channels, sr }. */
export function dress(take, sr, effect = 'normal') {
  if (!(loudness([take], sr) > SILENCE)) throw new Error('No se ha oído nada. Acércate al micrófono y prueba otra vez.');
  const { start, end } = findBounds([take], sr, { thresholdDb: -34, preroll: 0.02, postroll: 0.12 }), [tail, make] = EFFECTS[effect] ?? EFFECTS.normal, words = take.subarray(Math.round(start * sr), Math.round(end * sr)), dry = clean(words, sr), n = dry.length + Math.round(tail * sr), x = new Float32Array(n), edge = Math.min(dry.length >> 1, Math.round(0.01 * sr)); x.set(dry); for (let i = 0; i < edge; i++) x[dry.length - 1 - i] *= i / edge;
  let voice = null; const turned = (steps, body) => { voice ??= (() => { const track = trackPitch(x, sr); return { track, marks: pulsesOf(x, sr, track) }; })(); return bend(x, sr, voice.track, voice.marks, (_, f) => f * 2 ** (steps / 12), body); }, out = make({ x, n, sr, turned });
  const level = Math.max(...out.map(topOf)), gain = level > 0.95 ? 0.95 / level : 1, last = Math.min(n, Math.round(Math.max(0.08, tail * 0.6) * sr)); for (const y of out) for (let i = 0; i < n; i++) y[i] *= gain * Math.min(1, (n - 1 - i) / last); return { channels: out, sr };
}
