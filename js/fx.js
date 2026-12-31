// Eco y sala. Se les manda un poco de la canción y suman lo suyo a la salida; al soltarlos, lo que quede sonando se apaga solo.
const SIZE = 1 << 17, MASK = SIZE - 1; // 2,7 segundos de memoria
const FAINT = 6e-5;                     // por debajo de esto ya no se oye y se deja de calcular

export class Echo {
  constructor(sr) { this.sr = sr; this.L = new Float32Array(SIZE); this.R = new Float32Array(SIZE); this.w = 0; this.delay = Math.round(0.375 * sr); this.on = false; this.idle = true; this.send = 0; this.quiet = 0; this.s = new Float64Array(4); }
  start(seconds) { this.delay = Math.min(MASK - 1, Math.max(64, Math.round(seconds * this.sr))); if (this.idle) { this.L.fill(0); this.R.fill(0); this.s.fill(0); } this.on = true; this.idle = false; this.quiet = 0; }
  stop() { this.on = false; }
  process(inL, inR, outL, outR, n) {
    if (this.idle) return; const { L, R, delay, s, sr } = this, k = 1 - Math.exp(-1 / (0.004 * sr)), dark = 1 - Math.exp(-2 * Math.PI * 4200 / sr), thin = 1 - Math.exp(-2 * Math.PI * 190 / sr); let { w, send } = this, top = 0; const goal = this.on ? 1 : 0;
    for (let i = 0; i < n; i++) {
      send += (goal - send) * k; const a = L[(w - delay) & MASK], b = R[(w - delay) & MASK];
      s[0] += dark * (a - s[0]); s[1] += dark * (b - s[1]); s[2] += thin * (s[0] - s[2]); s[3] += thin * (s[1] - s[3]); // cada vuelta pierde agudos y graves
      L[w] = inL[i] * send + (s[1] - s[3]) * 0.66; R[w] = inR[i] * send + (s[0] - s[2]) * 0.66; w = (w + 1) & MASK;
      outL[i] += a * 0.75; outR[i] += b * 0.75; const loud = Math.abs(a) + Math.abs(b); if (loud > top) top = loud;
    }
    this.w = w; this.send = send; this.quiet = this.on || top > FAINT ? 0 : this.quiet + n; if (this.quiet > delay * 2) this.idle = true;
  }
}

const LINES = [1103, 1327, 1559, 1801, 2039, 2311, 2633, 2939], LONG = 4096, LAST = 3.2; // muestras de cada pared y segundos que tarda en apagarse
/** Una sala grande: ocho paredes que se devuelven el sonido entre todas. */
export class Room {
  constructor(sr) { this.sr = sr; this.on = false; this.idle = true; this.send = 0; this.quiet = 0; this.w = 0; this.lines = LINES.map(() => new Float32Array(LONG)); this.taps = LINES.map((n) => Math.round(n * sr / 48000)); this.loss = this.taps.map((n) => 10 ** (-3 * n / (LAST * sr))); this.s = new Float64Array(8); this.v = new Float64Array(8); this.thin = 0; this.pre = [new Float32Array(1024), new Float32Array(1024)]; }
  process(inL, inR, outL, outR, n) {
    if (this.on) { this.idle = false; this.quiet = 0; } if (this.idle) return;
    const { lines, taps, loss, s, v, pre } = this, k = 1 - Math.exp(-1 / (0.01 * this.sr)), dark = 0.55, thin = 1 - Math.exp(-2 * Math.PI * 180 / this.sr), mask = LONG - 1; let { w } = this, top = 0;
    for (let i = 0; i < n; i++) {
      this.send += ((this.on ? 1 : 0) - this.send) * k; let x = (inL[i] + inR[i]) * 0.5 * this.send; this.thin += thin * (x - this.thin); x -= this.thin;
      for (let j = 0; j < 2; j++) { const line = pre[j], d = line[(w - (j ? 379 : 142)) & 1023], y = d - 0.6 * x; line[w & 1023] = x + 0.6 * y; x = y; } // difumina la entrada
      for (let j = 0; j < 8; j++) { s[j] += dark * (lines[j][(w - taps[j]) & mask] - s[j]); v[j] = s[j] * loss[j]; }
      const l = v[0] - v[2] + v[4] - v[6], r = v[1] - v[3] + v[5] - v[7]; outL[i] += l * 0.5; outR[i] += r * 0.5; const loud = Math.abs(l) + Math.abs(r); if (loud > top) top = loud;
      for (let d = 1; d < 8; d <<= 1) for (let j = 0; j < 8; j++) if (!(j & d)) { const a = v[j], b = v[j | d]; v[j] = (a + b) * Math.SQRT1_2; v[j | d] = (a - b) * Math.SQRT1_2; }
      for (let j = 0; j < 8; j++) lines[j][w & mask] = v[j] + (j & 1 ? -x : x) * 0.5; w = (w + 1) & 0xffffff;
    }
    this.w = w; this.quiet = this.on || top > FAINT ? 0 : this.quiet + n; if (this.quiet > LONG) { this.idle = true; for (const line of lines) line.fill(0); s.fill(0); }
  }
}
