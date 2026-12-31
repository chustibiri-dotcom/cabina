// El canal de cada plato: tres bandas que llegan al silencio, filtro de un solo mando, volumen y los efectos que colorean.
const LOW = 250, HIGH = 2500;      // Hz donde se parten las bandas
const STEP = 16;                   // cada cuántas muestras se mueve el filtro
const LINE = 512;                  // memoria del «avión»

function coefs(type, hz, sr) {
  const w = 2 * Math.PI * hz / sr, cos = Math.cos(w), a = Math.sin(w) * Math.SQRT1_2, a0 = 1 + a;
  const b = type === 'low' ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2] : type === 'high' ? [(1 + cos) / 2, -1 - cos, (1 + cos) / 2] : [1 - a, -2 * cos, 1 + a];
  return Float64Array.of(b[0] / a0, b[1] / a0, b[2] / a0, -2 * cos / a0, (1 - a) / a0);
}
/** Pasa un filtro por un trozo, de `x` a `y`. */
function run(c, s, x, y, n) {
  const [b0, b1, b2, a1, a2] = c; let z1 = s[0], z2 = s[1];
  for (let i = 0; i < n; i++) { const v = x[i], o = b0 * v + z1; z1 = b1 * v - a1 * o + z2; z2 = b2 * v - a2 * o; y[i] = o; }
  s[0] = Math.abs(z1) < 1e-15 ? 0 : z1; s[1] = Math.abs(z2) < 1e-15 ? 0 : z2;
}
/** De la posición del mando (−1 a 1) a lo que multiplica: abajo del todo, silencio; arriba, 6 dB. */
const knob = (v) => (v >= 0 ? 10 ** (v * 0.3) : (1 + v) ** 2);

export class Strip {
  constructor(sr) {
    this.sr = sr; this.low = this.mid = this.high = 0; this.filter = 0; this.volume = 1; this.gain = 1; this.under = this.cuts = this.jet = false;
    this.parts = { l1: coefs('low', LOW, sr), h1: coefs('high', LOW, sr), l2: coefs('low', HIGH, sr), h2: coefs('high', HIGH, sr), all: coefs('all', HIGH, sr) };
    this.sides = [0, 1].map(() => ({ eq: Array.from({ length: 9 }, () => new Float64Array(2)), a: 0, b: 0, c: 0, d: 0, line: new Float32Array(LINE), low: new Float32Array(4096), mid: new Float32Array(4096), high: new Float32Array(4096) }));
    this.now = { low: 1, mid: 1, high: 1, volume: 1, filter: 0, under: 0, jet: 0, gate: 1 }; this.at = 0; this.time = 0; this.top = 0; this.way = 0;
  }

  process(L, R, n, beat = 0, step = 0) { this.tone(L, R, n, beat, step); this.fader(L, R, n); }

  /** Todo menos el volumen: es lo que se oye en los auriculares. */
  tone(L, R, n, beat = 0, step = 0) {
    const { parts, now } = this, to = { low: knob(this.low) * this.gain, mid: knob(this.mid) * this.gain, high: knob(this.high) * this.gain };
    for (const [c, x] of [L, R].entries()) {
      const { eq, low, mid, high } = this.sides[c];
      run(parts.l1, eq[0], x, low, n); run(parts.l1, eq[1], low, low, n); run(parts.all, eq[2], low, low, n);
      run(parts.h1, eq[3], x, high, n); run(parts.h1, eq[4], high, high, n);
      run(parts.l2, eq[5], high, mid, n); run(parts.l2, eq[6], mid, mid, n); run(parts.h2, eq[7], high, high, n); run(parts.h2, eq[8], high, high, n);
      for (let i = 0; i < n; i++) { const t = i / n; x[i] = low[i] * (now.low + (to.low - now.low) * t) + mid[i] * (now.mid + (to.mid - now.mid) * t) + high[i] * (now.high + (to.high - now.high) * t); }
    }
    Object.assign(now, to);
    if (this.filter !== 0 || Math.abs(now.filter) > 1e-4) this.sweep(L, R, n); else { now.filter = 0; this.way = 0; }
    if (this.under || now.under > 1e-4) this.sink(L, R, n); else now.under = 0;
    if (this.jet || now.jet > 1e-4) this.fly(L, R, n); else if (now.jet !== 0) { now.jet = 0; for (const s of this.sides) s.line.fill(0); }
    if (this.cuts || now.gate < 0.9999) this.chop(L, R, n, beat, step);
  }

  /** Un solo mando: a la izquierda se va cerrando por arriba; a la derecha, por abajo. En el centro no hace nada. */
  sweep(L, R, n) {
    const { now, sr } = this, k = 1 - Math.exp(-STEP / (0.012 * sr)), [p, q] = this.sides;
    for (let from = 0; from < n; from += STEP) {
      now.filter += (this.filter - now.filter) * k; const f = now.filter, far = Math.abs(f), hz = f < 0 ? 20000 * 0.0045 ** far : 20 * 450 ** far, wet = Math.min(1, far * 25);
      const g = Math.tan(Math.PI * Math.min(hz, sr * 0.45) / sr), damp = 1 / (0.75 + 0.75 * Math.min(1, far * 2)), a1 = 1 / (1 + g * (g + damp)), a2 = g * a1, a3 = g * a2, end = Math.min(n, from + STEP);
      const way = f < 0 ? -1 : 1; if (way !== this.way) { this.way = way; p.a = q.a = 0; p.b = way < 0 ? L[from] : 0; q.b = way < 0 ? R[from] : 0; } // arranca dejando pasar lo que ya sonaba
      for (let i = from; i < end; i++) {
        const x = L[i], v3 = x - p.b, v1 = a1 * p.a + a2 * v3, v2 = p.b + a2 * p.a + a3 * v3; p.a = 2 * v1 - p.a; p.b = 2 * v2 - p.b; L[i] = x + ((f < 0 ? v2 : x - damp * v1 - v2) - x) * wet;
        const y = R[i], u3 = y - q.b, u1 = a1 * q.a + a2 * u3, u2 = q.b + a2 * q.a + a3 * u3; q.a = 2 * u1 - q.a; q.b = 2 * u2 - q.b; R[i] = y + ((f < 0 ? u2 : y - damp * u1 - u2) - y) * wet;
      }
    }
  }

  /** «Bajo el agua»: se tapan los oídos y todo se mueve despacio. */
  sink(L, R, n) {
    const { now, sr } = this, k = 1 - Math.exp(-1 / (0.02 * sr)), hz = 440 * 2 ** (0.55 * Math.sin(this.time / sr * 2.4)), g = Math.tan(Math.PI * hz / sr), damp = 0.8, a1 = 1 / (1 + g * (g + damp)), a2 = g * a1, a3 = g * a2, [p, q] = this.sides; this.time += n; if (now.under === 0) { p.c = q.c = 0; p.d = L[0]; q.d = R[0]; }
    for (let i = 0; i < n; i++) {
      now.under += ((this.under ? 1 : 0) - now.under) * k;
      const v3 = L[i] - p.d, v1 = a1 * p.c + a2 * v3, v2 = p.d + a2 * p.c + a3 * v3; p.c = 2 * v1 - p.c; p.d = 2 * v2 - p.d; L[i] += (v2 * 1.15 - L[i]) * now.under;
      const u3 = R[i] - q.d, u1 = a1 * q.c + a2 * u3, u2 = q.d + a2 * q.c + a3 * u3; q.c = 2 * u1 - q.c; q.d = 2 * u2 - q.d; R[i] += (u2 * 1.15 - R[i]) * now.under;
    }
  }

  /** «Avión»: el sonido se suma a sí mismo un pelín después, y ese pelín va cambiando. */
  fly(L, R, n) {
    const { now, sr } = this, k = 1 - Math.exp(-1 / (0.01 * sr)), sides = [L, R];
    for (let i = 0; i < n; i++) {
      now.jet += ((this.jet ? 1 : 0) - now.jet) * k; const turn = 0.5 - 0.5 * Math.cos((this.time + i) / sr * 1.6), late = (0.0004 + 0.0048 * turn * turn) * sr, back = Math.floor(late), f = late - back;
      for (let c = 0; c < 2; c++) { const x = sides[c], { line } = this.sides[c], d = line[(this.at - back) & (LINE - 1)] * (1 - f) + line[(this.at - back - 1) & (LINE - 1)] * f; line[(this.at + 1) & (LINE - 1)] = x[i] + d * 0.6; x[i] += ((x[i] + d * 0.9) * 0.72 - x[i]) * now.jet; }
      this.at = (this.at + 1) & (LINE - 1);
    }
    this.time += n;
  }

  /** «Cortes»: abre y cierra cuatro veces por tiempo. */
  chop(L, R, n, beat, step) {
    const { now, sr } = this, k = 1 - Math.exp(-1 / (0.0007 * sr));
    for (let i = 0; i < n; i++) { const p = (beat + i * step) * 4, open = !this.cuts || p - Math.floor(p) < 0.52 ? 1 : 0; now.gate += (open - now.gate) * k; L[i] *= now.gate; R[i] *= now.gate; }
  }

  fader(L, R, n) {
    const from = this.now.volume, to = this.volume ** 2; let { top } = this;
    for (let i = 0; i < n; i++) { const g = from + (to - from) * i / n, l = L[i] *= g, r = R[i] *= g; if (l > top) top = l; else if (-l > top) top = -l; if (r > top) top = r; else if (-r > top) top = -r; }
    this.now.volume = to; this.top = top;
  }
  /** El pico que ha salido desde la última vez que se preguntó. */
  peak() { const { top } = this; this.top = 0; return top; }
}
