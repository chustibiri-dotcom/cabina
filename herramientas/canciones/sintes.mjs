// Instrumentos que Compás no tiene y hacen falta para bailar. Misma firma que los suyos: (frecuencia, muestras, { sr, level, rnd, hold }) → [izquierda, derecha].
const TAU = 2 * Math.PI;
const blep = (t, dt) => { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; };
export function saw(out, freq, gain, sr, phase) { let p = phase - Math.floor(phase); const dt = freq / sr; for (let i = 0; i < out.length; i++) { out[i] += gain * (2 * p - 1 - (p < dt || p > 1 - dt ? blep(p, dt) : 0)); p += dt; if (p >= 1) p -= 1; } }
function square(out, freq, gain, sr, width, bend = null) { let p = 0; const base = freq / sr; for (let i = 0; i < out.length; i++) { const dt = bend ? base * bend(i / sr) : base, q = p + 1 - width - Math.floor(p + 1 - width); out[i] += gain * ((p < width ? 1 : -1) + blep(p, dt) - blep(q, dt) - (2 * width - 1)); p += dt; if (p >= 1) p -= 1; } }

/** Filtro que se puede mover: `cut(segundos)` da los hercios. kind: low, high o band. */
export function moving(x, sr, cut, { kind = 'low', q = 0.7 } = {}) {
  let a = 0, b = 0, g = 0, d = 1; const k = 1 / q;
  for (let i = 0; i < x.length; i++) {
    if (i % 16 === 0) { g = Math.tan(Math.PI * Math.min(sr * 0.45, Math.max(10, cut(i / sr))) / sr); d = 1 / (1 + g * (g + k)); }
    const high = (x[i] - (g + k) * a - b) * d, band = g * high + a, low = g * band + b; a = g * high + band; b = g * band + low; x[i] = kind === 'low' ? low : kind === 'high' ? high : band * k;
  }
}
function shape(sides, sr, { attack = 0.003, decay = 1, sustain = 0.8, release = 0.1, hold, gain }) {
  const n = sides[0].length, off = hold * sr;
  for (let i = 0; i < n; i++) { const v = gain * Math.min(1, i / (attack * sr)) * (sustain + (1 - sustain) * Math.exp(-i / (decay * sr))) * (i > off ? Math.exp(-(i - off) / (release * sr)) : 1) * Math.min(1, (n - 1 - i) / 200); for (const x of sides) x[i] *= v; }
}

export const MORE = {
  /** Siete sierras un poco desafinadas: el sonido grande de los drops. */
  super: { release: 0.14, make(f, n, { sr, level, rnd, hold }) {
    const out = [new Float32Array(n), new Float32Array(n)];
    for (const [i, cents] of [-23, -15, -7, 0, 7, 15, 23].entries()) for (const [c, x] of out.entries()) saw(x, f * 2 ** (cents / 1200), (i === 3 ? 0.16 : (i + c) % 2 ? 0.17 : 0.09), sr, rnd());
    for (const x of out) { moving(x, sr, (t) => 1400 + f * 2 + 9500 * level * Math.exp(-t / 0.5), { q: 0.8 }); moving(x, sr, () => 130, { kind: 'high' }); }
    shape(out, sr, { attack: 0.002, decay: 0.5, sustain: 0.72, release: 0.14, hold, gain: 1.05 * level }); return out;
  } },
  /** Bajo que ruge: dos sierras que se persiguen y un grave limpio debajo. */
  reese: { release: 0.05, make(f, n, { sr, level, rnd, hold }) {
    const out = [new Float32Array(n), new Float32Array(n)], from = rnd() * 6;
    for (const [c, x] of out.entries()) { for (const cents of [-19, 2, 17]) saw(x, f * 2 ** ((cents + c * 5) / 1200), 0.27, sr, rnd()); moving(x, sr, (t) => 260 + f * 3 + 520 * level * (0.5 + 0.5 * Math.sin(TAU * 0.9 * t + from)), { q: 1.1 }); moving(x, sr, () => 95, { kind: 'high' }); for (let i = 0; i < n; i++) x[i] = Math.tanh(1.9 * x[i]) * 0.62 + 0.5 * Math.sin(TAU * f * i / sr); }
    shape(out, sr, { attack: 0.004, decay: 1.5, sustain: 0.8, release: 0.05, hold, gain: 0.95 * level }); return out;
  } },
  /** El pitido de una consola antigua. */
  pulso: { release: 0.03, make(f, n, { sr, level, hold }) {
    const x = new Float32Array(n); square(x, f, 0.34, sr, 0.25, (t) => 1 + (t > 0.16 ? 0.006 * Math.sin(TAU * 6 * t) : 0)); square(x, f * 2, 0.08, sr, 0.5); shape([x], sr, { attack: 0.001, decay: 0.16, sustain: 0.42, release: 0.03, hold, gain: level }); return [x, x];
  } },
  /** Bajo cuadrado y seco. */
  bajopulso: { release: 0.03, make(f, n, { sr, level, hold }) {
    const x = new Float32Array(n); square(x, f, 0.4, sr, 0.5); moving(x, sr, (t) => 300 + f * 3 + 2400 * level * Math.exp(-t / 0.07), { q: 1 }); for (let i = 0; i < n; i++) x[i] = x[i] * 0.8 + 0.45 * Math.sin(TAU * f * i / sr); shape([x], sr, { attack: 0.002, decay: 0.3, sustain: 0.55, release: 0.03, hold, gain: level }); return [x, x];
  } },
  /** El cencerro del phonk: dos ondas que no encajan, oídas por dos rendijas que resuenan, con el golpe del palo y la cinta a punto de romperse. */
  cencerrazo: { release: 0.05, make(f, n, { sr, level, rnd }) {
    const x = new Float32Array(n), out = new Float32Array(n); square(x, f, 0.5, sr, 0.5); square(x, f * 1.4815, 0.5, sr, 0.5); const low = Float32Array.from(x), high = Float32Array.from(x); moving(low, sr, () => f * 2.96, { kind: 'band', q: 3.2 }); moving(high, sr, () => Math.min(9000, f * 7.4), { kind: 'band', q: 1.6 });
    for (let i = 0; i < n; i++) { const t = i / sr, ring = 0.5 * Math.exp(-t / 0.018) + 0.5 * Math.exp(-t / 0.15); out[i] = level * (0.72 * Math.tanh((5 * low[i] + 3.4 * high[i] + 0.25 * x[i]) * ring * 1.6) + 0.3 * (rnd() - 0.5) * Math.exp(-t / 0.003)) * Math.min(1, i / 10, (n - 1 - i) / 200); }
    return [out, out];
  } },
  /** Cuerda pinchada, brillante y corta, para melodías que se pegan. */
  punta: { release: 0.16, make(f, n, { sr, level, rnd, hold }) {
    const out = [new Float32Array(n), new Float32Array(n)]; for (const [c, x] of out.entries()) { for (const cents of [-9, 6]) saw(x, f * 2 ** ((cents + c * 4) / 1200), 0.27, sr, rnd()); square(x, f, 0.1, sr, 0.4); moving(x, sr, (t) => 500 + f + 9000 * level * level * Math.exp(-t / 0.075), { q: 1.3 }); }
    shape(out, sr, { attack: 0.0015, decay: 0.2, sustain: 0.22, release: 0.16, hold, gain: 1.2 * level }); return out;
  } },
};

/** Ruido que sube hasta el golpe. */
export function riser(n, sr, rnd, { from = 350, to = 9000, note = 0 } = {}) {
  const out = [new Float32Array(n), new Float32Array(n)], total = n / sr;
  for (const x of out) { for (let i = 0; i < n; i++) x[i] = rnd() * 2 - 1; moving(x, sr, (t) => from * (to / from) ** (t / total), { kind: 'band', q: 1.6 }); }
  if (note) { let p = 0; for (let i = 0; i < n; i++) { p += note * 2 ** (i / n) / sr; const v = 0.14 * (2 * (p - Math.floor(p)) - 1); out[0][i] += v; out[1][i] += v; } }
  for (const x of out) for (let i = 0; i < n; i++) x[i] *= (i / n) ** 1.8 * Math.min(1, (n - i) / 240) * 0.5; return out;
}
/** Golpe que marca que empieza algo: un trueno grave y un plato. */
export function impact(n, sr, rnd) {
  const out = [new Float32Array(n), new Float32Array(n)]; let p = 0;
  for (let i = 0; i < n; i++) { const t = i / sr; p += (34 + 70 * Math.exp(-t / 0.05)) / sr; const v = 0.8 * Math.sin(TAU * p) * Math.exp(-t / 0.55); out[0][i] += v; out[1][i] += v; }
  for (const x of out) { const air = Float32Array.from({ length: n }, (_, i) => (rnd() * 2 - 1) * Math.exp(-i / sr / 0.85) * 0.34); moving(air, sr, (t) => 1200 + 9000 * Math.exp(-t / 0.5)); moving(air, sr, () => 500, { kind: 'high' }); for (let i = 0; i < n; i++) x[i] = (x[i] + air[i]) * Math.min(1, (n - i) / 4800); } return out;
}

/** Sube o baja una zona de frecuencias (campana). */
export function bell(x, sr, freq, db, q = 0.9) { const a = 10 ** (db / 40), w = TAU * freq / sr, al = Math.sin(w) / (2 * q), c = Math.cos(w), n = 1 + al / a, b0 = (1 + al * a) / n, b1 = -2 * c / n, b2 = (1 - al * a) / n, a2 = (1 - al / a) / n; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const y = b0 * x[i] + b1 * x1 + b2 * x2 - b1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; x[i] = y; } }
/** Abre en estéreo sin tocar lo que se oye en un solo altavoz: suma en un lado y resta en el otro la misma copia desordenada. */
export function widen([l, r], sr, amount, low) {
  const n = l.length, side = new Float32Array(n); for (let i = 0; i < n; i++) side[i] = (l[i] + r[i]) / 2; moving(side, sr, () => low, { kind: 'high' });
  for (const [d, g] of [[227, 0.62], [97, -0.58], [419, 0.55]]) { const line = new Float32Array(d); let k = 0; for (let i = 0; i < n; i++) { const w = side[i] + g * line[k], y = line[k] - g * w; line[k] = w; if (++k === d) k = 0; side[i] = y; } }
  for (let i = 0; i < n; i++) { l[i] += side[i] * amount; r[i] -= side[i] * amount; }
}
