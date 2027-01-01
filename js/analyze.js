// Escuchar una canción entera y sacar en claro lo que hace falta para pincharla: tempo exacto, dónde cae el uno, tono, volumen, partes y la onda para dibujarla.
// Una canción es { left, right, sr } con muestras de 16 bits o de coma flotante. Tarda un segundo o dos: se hace en otro hilo y se guarda.
export const WAVE = 150; // medidas de onda por segundo
const RATE = 200; // medidas de ritmo por segundo
const scaleOf = (x) => (x instanceof Int16Array ? 1 / 32768 : 1), sum = (x) => { let s = 0; for (const v of x) s += v; return s; };

/** Cuándo suena algo por primera vez (en segundos), aunque delante haya silencio. */
export function firstHit(x, sr) {
  const top = Math.min(x.length, Math.round(0.5 * sr)); let peak = 0; for (let i = 0; i < top; i++) peak = Math.max(peak, Math.abs(x[i]));
  if (peak > 0) for (let i = 0; i < top; i++) if (Math.abs(x[i]) > peak * 0.25) return i / sr; return 0;
}

/** Energía y arranques de graves, medios y agudos, doscientas veces por segundo. */
function curves({ left, right, sr }) {
  const n = left.length, k = scaleOf(left) / 2, hop = sr / RATE, count = Math.max(1, Math.floor(n / hop)), out = { count, low: new Float32Array(count), mid: new Float32Array(count), high: new Float32Array(count), kick: new Float32Array(count), snap: new Float32Array(count) };
  const slow = 1 - Math.exp(-2 * Math.PI * 180 / sr), fast = 1 - Math.exp(-2 * Math.PI * 2400 / sr); let a = 0, a2 = 0, b = 0, top = 0; const past = [0, 0, 0];
  for (let i = 0; i < n; i += 7) top = Math.max(top, Math.abs(left[i] + right[i]) * k); if (top < 1e-4) return out;
  for (let f = 0, i = 0; f < count; f++) {
    const end = Math.min(n, Math.round((f + 1) * hop)), size = Math.max(1, end - i); let low = 0, mid = 0, high = 0;
    for (; i < end; i++) { const v = (left[i] + right[i]) * k / top; a += slow * (v - a); a2 += slow * (a - a2); b += fast * (v - b); low += a2 * a2; mid += (b - a) ** 2; high += (v - b) ** 2; }
    const now = [low, mid, high].map((e) => Math.log1p(2000 * e / size)), rise = now.map((e, j) => (f ? Math.max(0, e - past[j]) : e * 0.6));
    out.low[f] = low / size; out.mid[f] = mid / size; out.high[f] = high / size; out.kick[f] = rise[0]; out.snap[f] = rise[1] + rise[2];
    for (let j = 0; j < 3; j++) past[j] = now[j] > past[j] ? now[j] : past[j] + 0.35 * (now[j] - past[j]);
  }
  return out;
}

/** Parecido de una curva consigo misma un rato después (hasta 1). */
function likeItself(curve, lag, mean) { const whole = Math.floor(lag), part = lag - whole, end = curve.length - whole - 1; let s = 0, e = 0; if (end < 20) return 0; for (let i = 0; i < end; i++) { const v = curve[i] - mean; s += v * (curve[i + whole] * (1 - part) + curve[i + whole + 1] * part - mean); e += v * v; } return e > 0 ? s / e : 0; }
/** Lo que late una curva a esa frecuencia, de 0 a 1. */
function beating(curve, hz) { const c = Math.cos(2 * Math.PI * hz / RATE), s = Math.sin(2 * Math.PI * hz / RATE); let re = 0, im = 0, x = 1, y = 0; for (let i = 0; i < curve.length; i++) { const v = curve[i]; re += v * x; im += v * y; const nx = x * c - y * s; y = x * s + y * c; x = nx; if ((i & 1023) === 1023) { const m = 1 / Math.hypot(x, y); x *= m; y *= m; } } return Math.hypot(re, im); }

/** El tempo exacto cerca de `bpm`, y cuántos golpes recoge su rejilla de negras, corcheas y semicorcheas. */
function gridAt(curve, bpm, fine) {
  const total = sum(curve) || 1, step = 60 / (curve.length / RATE) / fine, span = Math.max(bpm * 0.012, 0.8), tries = []; for (let b = bpm - span; b <= bpm + span; b += step) tries.push([b, [1, 2, 4].reduce((s, k) => s + beating(curve, b / 60 * k), 0) / total]);
  let at = 0; for (let i = 0; i < tries.length; i++) if (tries[i][1] > tries[at][1]) at = i; const [, p] = tries[at], l = tries[at - 1]?.[1] ?? p, r = tries[at + 1]?.[1] ?? p, bend = l - 2 * p + r; return { bpm: tries[at][0] + (bend < 0 ? 0.5 * (l - r) / bend * step : 0), full: p };
}

function tempoOf(curve, asked) {
  const mean = sum(curve) / curve.length, score = (bpm) => { const beat = 60 / bpm * RATE; let s = 0, w = 0; for (const [beats, k] of [[1, 1], [2, 0.8], [4, 0.7]]) if (beats * beat < curve.length * 0.7) { s += k * likeItself(curve, beats * beat, mean); w += k; } return w ? s / w : 0; }, usual = (bpm) => Math.exp(-0.5 * (Math.log2(bpm / 108) / 0.45) ** 2);
  let best = { bpm: null, sure: 0, value: 0 }; if (mean <= 0 || curve.length < 4 * RATE) return best;
  for (let bpm = 66; bpm <= 184; bpm += 0.5) { const sure = score(bpm), value = Math.max(0, sure) * usual(bpm); if (value > best.value) best = { bpm, sure, value }; } if (!best.bpm) return best;
  // Un ritmo a contratiempo (reguetón, trap…) también se parece a sí mismo cada tres semicorcheas, y cualquiera, al doble y a la mitad. De los tempos parientes vale el que recoge más golpes en su rejilla.
  const middle = curve.subarray(Math.max(0, curve.length / 2 - 30 * RATE), curve.length / 2 + 30 * RATE), first = best.bpm; let top = 0;
  for (const k of [1, 3 / 4, 4 / 3, 2 / 3, 3 / 2, 4 / 5, 5 / 4, 1 / 2, 2, 3 / 8, 8 / 3]) { const bpm = first * k; if (bpm < 66 || bpm > 184) continue; const sure = score(bpm), value = Math.max(0, sure) * usual(bpm) * gridAt(middle, bpm, 10).full; if (value > top) { top = value; best = { bpm, sure }; } }
  if (asked) { const near = Math.max(...[-2, -1, 0, 1, 2].map((k) => score(asked * (1 + k * 0.003)))); if (near > 0.55 * best.sure) best = { bpm: asked, sure: near }; }
  return { bpm: gridAt(curve, best.bpm, 16).bpm, sure: best.sure }; // medio por ciento de error son varios tiempos al cabo de una canción: se afina hasta que todos los golpes caen a la vez
}

/** Dónde caen los golpes dentro de una corchea: se pliega la canción entera sobre una sola y se mira dónde se amontona. */
function phaseOf({ kick, snap, count }, bpm) {
  const beat = 30 / bpm * RATE, bins = 64, fold = new Float64Array(bins); for (let i = 0; i < count; i++) { const v = kick[i] + 0.3 * snap[i]; if (!v) continue; const p = (i / beat - Math.floor(i / beat)) * bins, j = Math.floor(p), f = p - j; fold[j] += v * (1 - f); fold[(j + 1) % bins] += v * f; }
  const soft = Array.from(fold, (_, i) => 0.5 * fold[i] + 0.25 * (fold[(i + 1) % bins] + fold[(i + bins - 1) % bins])); let top = 0; for (let i = 0; i < bins; i++) if (soft[i] > soft[top]) top = i;
  let s = 0, w = 0; for (let k = -2; k <= 2; k++) { const v = fold[(top + k + bins) % bins]; s += k * v; w += v; } return ((top + (w ? s / w : 0)) / bins * beat + 0.35) / RATE; // un golpe se nota, de media, un poco después de empezar
}

/** Transformada rápida, en el sitio, con las vueltas ya calculadas. */
function makeFft(n) {
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), flip = new Uint32Array(n); for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = -Math.sin(2 * Math.PI * i / n); } for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; flip[i] = j; }
  return (re, im) => { for (let i = 0; i < n; i++) if (i < flip[i]) { const j = flip[i]; let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } for (let len = 2; len <= n; len <<= 1) { const half = len >> 1, jump = n / len; for (let i = 0; i < n; i += len) for (let k = 0; k < half; k++) { const p = i + k, q = p + half, c = cos[k * jump], s = sin[k * jump], xr = re[q] * c - im[q] * s, xi = re[q] * s + im[q] * c; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; } } };
}
const SIZE = 4096, fft = makeFft(SIZE), HANN = Float64Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / SIZE));
/** Las doce notas que suenan a partir de cada momento de `times` (en segundos) y durante `long`, sin los armónicos de las graves. */
function notesAt({ left, right, sr }, times, long = 0.512) {
  const step = Math.max(1, Math.round(long * sr / SIZE)), rate = sr / step, k = scaleOf(left) / 2 / step, from = Math.ceil(60 / rate * SIZE), to = Math.floor(1800 / rate * SIZE), note = Uint8Array.from({ length: to }, (_, i) => (i ? Math.round(69 + 12 * Math.log2(i * rate / SIZE / 440)) : 0)), re = new Float64Array(SIZE), im = new Float64Array(SIZE); let flat = 0;
  const list = times.map((t) => {
    const start = Math.round(t * sr); for (let i = 0; i < SIZE; i++) { let s = 0; const j = start + i * step; if (j >= 0 && j + step <= left.length) for (let q = 0; q < step; q++) s += left[j + q] + right[j + q]; re[i] = s * k * HANN[i]; im[i] = 0; } fft(re, im);
    const heard = new Float64Array(128), out = new Float64Array(12); let logs = 0, total = 0; for (let i = from; i < to; i++) { const e = re[i] ** 2 + im[i] ** 2 + 1e-9; re[i - 1] = Math.max(0, re[i - 1]); logs += Math.log(e); total += e; heard[note[i]] = Math.max(heard[note[i]], e); }
    for (let m = 0; m < 128; m++) heard[m] = Math.sqrt(heard[m]); for (let m = 0; m < 128; m++) { for (const [up, part] of [[12, 0.55], [19, 0.45], [24, 0.3], [28, 0.25], [31, 0.2]]) if (m >= up) heard[m] = Math.max(0, heard[m] - part * heard[m - up]); out[m % 12] += heard[m]; } flat += Math.exp(logs / (to - from)) / (total / (to - from)) / times.length; return out;
  });
  return { list, flat };
}
const alike = (a, b) => { let s = 0, x = 1e-12, y = 1e-12; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; x += a[i] ** 2; y += b[i] ** 2; } return s / Math.sqrt(x * y); };
// Cuánto suele sonar cada nota en la música mayor y menor (Albrecht y Shanahan, 2013).
const MAJOR = [0.238, 0.006, 0.111, 0.006, 0.137, 0.094, 0.016, 0.214, 0.009, 0.08, 0.008, 0.081], MINOR = [0.22, 0.006, 0.104, 0.123, 0.019, 0.103, 0.012, 0.214, 0.062, 0.022, 0.061, 0.052];
function keyOf(notes) { const all = new Float64Array(12); for (const v of notes) { const t = sum(v) || 1; for (let i = 0; i < 12; i++) all[i] += v[i] / t; } const mean = sum(all) / 12, best = { key: null, minor: null, score: -2 }; if (mean) for (let key = 0; key < 12; key++) for (const [minor, shape] of [[false, MAJOR], [true, MINOR]]) { const score = alike(Array.from({ length: 12 }, (_, i) => all[(i + key) % 12] - mean), shape.map((v) => v - 1 / 12)); if (score > best.score) Object.assign(best, { key, minor, score }); } return best; }

// Lo que suele sonar en cada corchea del compás: bombo en el uno, caja enfrente y acorde nuevo al empezar. Los números salen de medir ciento ochenta ritmos de catorce estilos.
const BAR = { kick: [1.3, -1, -0.5, 0.1, 0.1, 0.4, -0.1, -0.2], mid: [0.6, -0.8, 0.1, -0.3, 0.5, 0, 0.5, -0.6], high: [-0.7, -0.8, 0.5, 0.2, 0.6, -0.4, 0.8, -0.1], chord: [1.3, 0.1, -0.8, -0.2, -0.4, 0, 0.1, 0] };
/** Cuál de las ocho corcheas del compás es el uno. `at`: cuándo cae cada una; `notes`: lo que suena desde ahí durante `wide` corcheas. */
function downbeat(c, notes, at, wide) {
  const top = (x, t, a, b) => { let m = 0; const p = Math.round(t * RATE); for (let i = p + a; i <= p + b; i++) m = Math.max(m, x[i] ?? 0); return m; }, heard = { kick: at.map((t) => top(c.kick, t, -2, 4)), mid: at.map((t) => Math.sqrt(top(c.mid, t, -1, 8))), high: at.map((t) => Math.sqrt(top(c.high, t, -1, 8))), chord: notes.map((v, e) => (e >= wide ? 1 - alike(v, notes[e - wide]) : 0)) }, vote = new Float64Array(8);
  for (const [name, usual] of Object.entries(BAR)) { const bar = Float64Array.from({ length: 8 }, (_, p) => { let s = 0, n = 0; for (let e = p; e < at.length; e += 8) { s += heard[name][e]; n++; } return n ? s / n : 0; }), mean = sum(bar) / 8 || 1; for (let one = 0; one < 8; one++) for (let p = 0; p < 8; p++) vote[one] += usual[p] * (bar[(one + p) % 8] / mean - 1); }
  let best = 0; for (let p = 1; p < 8; p++) if (vote[p] > vote[best] + 1e-9) best = p; return best;
}

/** Las partes de la canción: dónde entra, dónde pega fuerte, dónde para y dónde empieza a irse. */
function partsOf(c, bpm, from, seconds) {
  const bar = 240 / bpm, bars = Math.floor((seconds - from) / bar + 0.15); if (bars < 8) return [['Entrada', from]];
  const level = (x, b) => { let s = 0; const p = Math.round((from + b * bar) * RATE), q = Math.min(c.count, Math.round((from + (b + 1) * bar) * RATE)); for (let i = p; i < q; i++) s += x[i]; return 10 * Math.log10(s / Math.max(1, q - p) + 1e-6); }, low = Array.from({ length: bars }, (_, b) => level(c.low, b)), rest = Array.from({ length: bars }, (_, b) => Math.max(level(c.mid, b), level(c.high, b)));
  const floor = Math.max(...low) - 24, power = low.map((v, b) => 0.6 * Math.max(floor, v) + 0.4 * Math.max(floor, rest[b])), mean = (x, a, b) => { const y = x.slice(Math.max(0, a), Math.max(0, b)); return y.length ? sum(y) / y.length : floor; };
  const edges = []; for (let b = 4; b <= bars - 4; b++) { const rise = mean(power, b, b + 4) - mean(power, b - 4, b), step = mean(power, b, b + 2) - mean(power, b - 2, b); edges.push({ b, rise, size: Math.abs(rise) + 0.7 * Math.abs(step) + (b % 8 === 0 ? 1 : b % 4 === 0 ? 0.6 : 0) }); }
  const cuts = []; for (const e of [...edges].sort((x, y) => y.size - x.size)) if (e.size > 2.2 && cuts.every((o) => Math.abs(o.b - e.b) >= 6)) cuts.push(e);
  const ranked = [...power].sort((x, y) => y - x), strong = ranked[Math.floor(bars * 0.45)] - 1, ups = cuts.filter((e) => e.rise > 1 && mean(power, e.b, e.b + 8) >= strong - 1).sort((x, y) => y.rise + mean(power, y.b, y.b + 8) - x.rise - mean(power, x.b, x.b + 8)).slice(0, 2).sort((x, y) => x.b - y.b), marks = [['Entrada', 0], ...ups.map((e, i) => [ups.length > 1 ? `Fuerte ${i + 1}` : 'Fuerte', e.b])];
  const falls = cuts.filter((e) => e.rise < -1 && e.b > (ups[0]?.b ?? 0) && e.b < bars * 0.85), pause = falls.sort((x, y) => x.rise - y.rise).find((e) => !ups.length || e.b < (ups[1]?.b ?? bars * 0.8)); if (pause) marks.push(['Pausa', pause.b]);
  const last = cuts.filter((e) => e.rise < -0.5 && e.b >= bars * 0.6 && e.b <= bars - 7 && e.b !== pause?.b).sort((x, y) => y.b - x.b)[0]; if (last) marks.push(['Final', last.b]); else if (bars >= 40) marks.push(['Final', Math.floor((bars - 9) / 8) * 8]);
  return marks.sort((x, y) => x[1] - y[1]).filter(([, b], i, all) => !i || b > all[i - 1][1]).map(([name, b]) => [name, from + b * bar]);
}

/** Volumen percibido (BS.1770), sin contar los silencios. */
export function loudnessOf({ left, right, sr }) {
  const k = scaleOf(left), hop = Math.round(sr * 0.1), blocks = new Float64Array(Math.ceil(left.length / hop) + 1), K = Math.tan(Math.PI * 1681.974450955533 / sr), Q = 0.7071752369554196, Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416, a0 = 1 + K / Q + K * K, H = Math.tan(Math.PI * 38.13547087602444 / sr), P = 0.5003270373238773, c0 = 1 + H / P + H * H;
  const b0 = (Vh + Vb * K / Q + K * K) / a0, b1 = 2 * (K * K - Vh) / a0, b2 = (Vh - Vb * K / Q + K * K) / a0, a1 = 2 * (K * K - 1) / a0, a2 = (1 - K / Q + K * K) / a0, d1 = 2 * (H * H - 1) / c0, d2 = (1 - H / P + H * H) / c0;
  for (const x of [left, right]) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i] * k, y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2, z = y - 2 * y1 + y2 - d1 * z1 - d2 * z2; x2 = x1; x1 = v; y2 = y1; y1 = y; z2 = z1; z1 = z; blocks[(i / hop) | 0] += z * z; } }
  const power = []; for (let i = 0; i + 3 < blocks.length; i++) power.push((blocks[i] + blocks[i + 1] + blocks[i + 2] + blocks[i + 3]) / (4 * hop)); const db = (p) => -0.691 + 10 * Math.log10(p), heard = power.filter((p) => p > 0 && db(p) > -70); if (!heard.length) return -Infinity;
  const gate = db(sum(heard) / heard.length) - 10, loud = heard.filter((p) => db(p) > gate); return db(sum(loud) / loud.length);
}
/** Lo que hay que subir o bajar una canción para que todas suenen igual de fuerte. */
export function gainFor(song, target = -12) { const level = loudnessOf(song); return Number.isFinite(level) ? Math.min(4, Math.max(0.2, 10 ** ((target - level) / 20))) : 1; }

/** La onda para dibujarla: el pico de graves, medios y agudos en cada trocito, de 0 a 255. */
export function waveOf({ left, right, sr }, gain = 1) {
  const n = left.length, count = Math.ceil(n / sr * WAVE), out = { rate: WAVE, low: new Uint8Array(count), mid: new Uint8Array(count), high: new Uint8Array(count) }, k = scaleOf(left) / 2 * gain, slow = 1 - Math.exp(-2 * Math.PI * 170 / sr), fast = 1 - Math.exp(-2 * Math.PI * 2600 / sr); let a = 0, a2 = 0, b = 0;
  for (let f = 0, i = 0; f < count; f++) { const end = Math.min(n, Math.round((f + 1) * sr / WAVE)); let low = 0, mid = 0, high = 0; for (; i < end; i++) { const v = (left[i] + right[i]) * k; a += slow * (v - a); a2 += slow * (a - a2); b += fast * (v - b); const l = Math.abs(a2), m = Math.abs(b - a), h = Math.abs(v - b); if (l > low) low = l; if (m > mid) mid = m; if (h > high) high = h; } out.low[f] = Math.min(255, low * 480); out.mid[f] = Math.min(255, mid * 420); out.high[f] = Math.min(255, high * 680); }
  return out;
}

/** @returns {{ bpm: number|null, from: number, sure: number, key: number|null, minor: boolean|null, gain: number, marks: [string, number][] }} */
export function analyze(song, { asked = null } = {}) {
  const seconds = song.left.length / song.sr, c = curves(song), flux = Float32Array.from(c.kick, (v, i) => v + c.snap[i]), { bpm, sure } = tempoOf(flux, asked), gain = gainFor(song);
  if (!bpm) return { bpm: null, from: 0, sure: 0, key: null, minor: null, gain, marks: [['Entrada', 0]] };
  const half = 30 / bpm, phase = phaseOf(c, bpm) % half, wide = Math.max(1, Math.round(0.5 / half)), eighths = Array.from({ length: Math.max(1, Math.floor((seconds - phase) / half)) }, (_, e) => phase + e * half), one = downbeat(c, notesAt(song, eighths, wide * half).list, eighths, wide), from = phase + one * half;
  const { list, flat } = notesAt(song, eighths.filter((_, e) => (e - one) % 2 === 0)), { key, minor, score } = keyOf(list), tonal = flat < 0.2 && score > 0.4;
  return { bpm, from, sure: Math.max(0, Math.min(1, sure)), key: tonal ? key : null, minor: tonal ? minor : null, gain, marks: partsOf(c, bpm, from, seconds) };
}

const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Muchos archivos dicen su tempo y su tono en el nombre: «Funky loop 104 bpm Em». */
export function readTitle(title) {
  const text = String(title ?? '').replace(/_/g, ' '), tempo = /(?:^|[^\d.])(\d{2,3})(?:[.,]\d+)?\s*-?\s*bpm/i.exec(text) ?? /\bbpm\s*[:=-]?\s*(\d{2,3})\b/i.exec(text), bpm = tempo && Number(tempo[1]) >= 50 && Number(tempo[1]) <= 220 ? Number(tempo[1]) : null;
  const tone = /(?:^|[^A-Za-z#])([A-G])\s?(#|b|♯|♭|sharp|flat)?\s*-?\s*(major|minor|maj|min|mayor|menor|m)(?![a-z])/.exec(text.replace(/Major|MAJOR/g, 'major').replace(/Minor|MINOR/g, 'minor').replace(/\bMaj\b|\bMAJ\b/g, 'maj').replace(/\bMin\b|\bMIN\b/g, 'min')); if (!tone) return { bpm, key: null, minor: null };
  const shift = /^(#|♯|sharp)$/.test(tone[2] ?? '') ? 1 : tone[2] ? -1 : 0; return { bpm, key: (LETTER[tone[1]] + shift + 12) % 12, minor: /^(minor|min|menor|m)$/.test(tone[3]) };
}
