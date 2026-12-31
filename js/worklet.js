// No se toca a mano: lo escribe «npm run preparar» juntando grid.js, deck.js, strip.js, fx.js, booth.js, processor.js.
const gridJs = (() => {
// Cuentas de tiempos. Una rejilla es { bpm, from }: el tempo y el segundo en el que cae el primer tiempo fuerte.
const beatAt = ({ bpm, from }, seconds) => (seconds - from) * bpm / 60;
const timeOf = ({ bpm, from }, beat) => from + beat * 60 / bpm;
const wrap = (x, every) => { const r = x - Math.round(x / every) * every; return r === 0 ? 0 : r; };
/** Lo que falta (o sobra) para caer en un tiempo: de −0,5 a 0,5. */
const wrapBeat = (x) => wrap(x, 1);
const nearestBeat = (grid, seconds, every = 1) => timeOf(grid, Math.round(beatAt(grid, seconds) / every) * every);

/** Por cuánto hay que multiplicar el tempo `mine` para que cuadre con `theirs`, a su paso, al doble o a la mitad. */
function matchTempo(mine, theirs) {
  return [1, 0.5, 2].map((k) => theirs * k / mine).reduce((a, b) => (Math.abs(Math.log(b)) < Math.abs(Math.log(a)) - 1e-9 ? b : a));
}

/**
 * Tiempos que hay que adelantar `mine` para que sus golpes caigan con los de `other`.
 * `pace`: golpes del otro por cada uno mío. `every`: 4 para que además coincida el principio del compás.
 */
const phaseGap = (other, mine, pace = 1, every = 1) => (pace >= 1 ? wrap(other - pace * mine, every) / pace : wrap(other / pace - mine, every));
return { beatAt, timeOf, wrapBeat, nearestBeat, matchTempo, phaseGap };
})();

const deckJs = (() => {
// Un plato: lee la canción a la velocidad y en el sentido que toque, muestra a muestra.
// Solo números: corre en el hilo de sonido, en la página o en las pruebas.
const { beatAt, timeOf, wrapBeat } = gridJs;

/** Segundos de canción en una vuelta de disco (33 vueltas y un tercio por minuto). */
const TURN = 1.8;
const GRIP = 150;                  // lo tensa que va la mano con el disco (1/s)
const CATCH = 0.02, STOP = 0.045, GLIDE = 0.3; // segundos: coger la marcha, pararse y seguir girando si se lanza
const FLUNG = 2;                   // velocidad de más con la que se entiende que lo han lanzado
const RISE = 32, FALL = 240;       // muestras de entrada y de salida en cada salto
const LOUD = 4;                    // por debajo de un cuarto de su velocidad, el disco suena más bajo, como con una aguja
const BRAKE = 0.9;                 // segundos que tarda «freno» en parar la canción
const CHUNK = 64;

class Deck {
  constructor(sr) { this.sr = sr; this.tempo = 1; this.slip = true; this.snap = true; this.heard = 0; this.gap = sr / 60; this.ghost = { track: null, pos: 0, v: 0, left: 0 }; this.track = null; this.rest(); }

  rest() {
    this.pos = 0; this.v = 0; this.cue = 0; this.playing = false; this.ended = false; this.preview = false; this.fresh = RISE; this.glide = false;
    this.hand = null; this.loop = null; this.roll = null; this.shadow = null; this.holds = new Set(); this.brake = 1; this.push = 0; this.pushed = 0;
  }

  /** track: { left, right, sr, bpm, from }, con las muestras en enteros de 16 bits. */
  load(track, { at = 0 } = {}) {
    this.leave(); this.rest(); this.track = track ? { ...track, frames: track.left.length, ratio: track.sr / this.sr } : null;
    if (track) this.cue = this.pos = at * track.sr;
  }

  // —— Dónde está ——
  get seconds() { return this.track ? this.pos / this.track.sr : 0; }
  get speed() { return this.track ? this.v / this.track.ratio : 0; }
  get bpm() { return this.track?.bpm ? this.track.bpm * this.tempo : null; }
  get beat() { return this.track?.bpm ? beatAt(this.track, this.seconds) : 0; }
  frameOf(beat) { return timeOf(this.track, beat) * this.track.sr; }

  // —— Marcha ——
  start() {
    if (!this.track) return; if (this.pos >= this.track.frames - 1) this.pos = this.cue;
    this.playing = true; this.ended = false; if (!this.hand && Math.abs(this.speed) < 0.5) { this.v = this.goal(); this.fresh = 0; }
  }
  play() { if (this.preview) { this.preview = false; return; } this.start(); }
  pause() { this.playing = false; this.preview = false; this.glide = false; if (this.shadow !== null) this.back(); }
  /** Se queda clavado en un sitio, sin inercia. */
  park(pos) { this.leave(); this.pos = pos; this.v = 0; this.playing = false; this.preview = false; this.glide = false; this.shadow = null; this.release(); }
  release() { if (this.loop && !(this.pos >= this.loop.from - 1 && this.pos < this.loop.to)) this.loop = null; }

  setCue() { if (!this.track) return; const { sr } = this.track, beat = this.beat; this.cue = this.snap && this.track.bpm ? Math.max(0, this.frameOf(Math.round(beat))) : Math.max(0, this.pos); if (this.cue / sr > this.track.frames / sr) this.cue = 0; }
  cueDown() {
    if (!this.track) return;
    if (this.playing && !this.preview) this.park(this.cue);
    else if (Math.abs(this.pos - this.cue) < 0.03 * this.track.sr) { this.pos = this.cue; this.preview = true; this.start(); } else { this.setCue(); this.park(this.cue); }
  }
  cueUp() { if (this.preview) this.park(this.cue); }
  bend(way) { this.push = way; this.pushed = 0; }

  // —— La mano ——
  grab() {
    if (!this.track || this.hand) return; if (this.playing && this.slip) this.shadow ??= this.pos;
    const aim = this.pos + this.v * this.sr / GRIP; // donde se pararía solo: así no recula al agarrarlo
    this.hand = { origin: aim, aim, step: 0, left: 0, last: this.heard }; this.glide = false;
  }
  /** `by`: segundos de canción que lleva movidos el dedo desde que agarró el disco. */
  drag(by) {
    const h = this.hand; if (!h) return;
    const gap = this.heard - h.last; h.last = this.heard; if (gap > 0.003 * this.sr && gap < 0.04 * this.sr) this.gap += (gap - this.gap) * 0.1; // cada cuánto avisa esta pantalla
    h.left = Math.max(1, Math.round(this.gap * 1.3)); // un poco más largo que la espera: si un aviso se retrasa, el disco no da un tirón
    h.step = (h.origin + by * this.track.sr - h.aim) / h.left;
  }
  drop() {
    if (!this.hand) return; this.hand = null;
    this.glide = Math.abs(this.v - this.goal()) > FLUNG * this.track.ratio; if (!this.glide && this.shadow !== null && !this.holds.size) this.back();
  }

  // —— Saltos ——
  /** Deja sonando un instante lo que sonaba, para que el corte no chasquee. */
  leave() { if (this.track && this.v !== 0) { const g = this.ghost; g.track = this.track; g.pos = this.pos; g.v = this.v; g.left = FALL; } this.fresh = 0; }
  back() { this.leave(); this.pos = this.shadow; this.shadow = null; this.glide = false; this.v = this.hand ? this.v : this.goal(); }
  seek(seconds) {
    if (!this.track) return; this.leave(); this.pos = Math.min(this.track.frames, Math.max(0, seconds * this.track.sr)); this.ended = false; if (this.shadow !== null) this.shadow = this.pos;
    if (this.hand) { this.hand.aim = this.hand.origin = this.pos; this.hand.left = 0; } this.release();
  }
  /** Va a un punto sin perder el ritmo y, si estaba parado, arranca. */
  point(seconds) {
    if (!this.track) return; const late = this.playing && this.snap && this.track.bpm ? wrapBeat((this.shadow === null ? this.beat : beatAt(this.track, this.shadow / this.track.sr)) - beatAt(this.track, seconds)) * 60 / this.track.bpm : 0;
    this.seek(Math.max(0, seconds + late)); if (this.preview) this.preview = false; else if (!this.playing) this.start();
  }
  /** Adelanta la canción unos tiempos (o la atrasa). */
  shift(beats) { if (this.track?.bpm) { const by = beats * 60 / this.track.bpm * this.track.sr; this.leave(); this.pos += by; if (this.shadow !== null) this.shadow += by; this.release(); } }

  // —— Bucles ——
  span(beats, from) { const unit = Math.min(1, beats), first = from ?? Math.floor(this.beat / unit + 0.1) * unit; return { first, beats, from: this.frameOf(first), to: this.frameOf(first + beats) }; }
  loopFor(beats) {
    if (!this.track?.bpm) return; if (this.loop?.beats === beats) { this.loop = null; return; }
    this.loop = this.span(beats, this.loop?.first); this.wrapIn(this.loop);
  }
  unloop() { this.loop = null; }
  wrapIn({ from, to }) { if (this.shadow !== null) { if (this.shadow >= to) this.shadow = from + (this.shadow - from) % (to - from); } else if (this.pos >= to) { this.leave(); this.pos = from + (this.pos - from) % (to - from); } }

  // —— Efectos que mueven el disco: duran mientras se aprietan y la canción sigue corriendo por debajo ——
  hold(name, on) {
    if (!this.track) return;
    if (on) { if (!this.playing || this.holds.has(name)) return; this.shadow ??= this.pos; this.holds.add(name); if (name === 'repetir' && this.track.bpm) this.roll = this.span(0.5); if (name === 'freno') this.brake = 1; return; }
    if (!this.holds.delete(name)) return; if (name === 'repetir') this.roll = null; if (name === 'freno') this.brake = 1;
    if (!this.holds.size && this.shadow !== null && !this.hand) this.back();
  }

  /** Lo que tiene que avanzar en cada muestra cuando nadie lo toca. */
  goal() { if (!this.playing) return 0; let speed = this.pace(); if (this.holds.has('atras')) speed = -speed; if (this.holds.has('freno')) speed *= this.brake; return speed; }
  pace() { return this.track.ratio * this.tempo * (1 + this.push * (0.03 + 0.06 * Math.min(1, this.pushed / (0.8 * this.sr)))); }

  // —— Sonido ——
  /** Suma `n` muestras a L y R. */
  render(L, R, n) {
    this.heard += n; if (!this.track) return;
    for (let at = 0; at < n; at += CHUNK) this.chunk(L, R, at, Math.min(n, at + CHUNK));
  }

  chunk(L, R, from, end) {
    const { ghost } = this;
    if (ghost.left > 0) this.fade(L, R, from, end);
    if (!this.hand && !this.playing && this.v === 0) return;
    const { track, hand, sr } = this, { frames, ratio } = track, size = end - from, w = GRIP / sr, w2 = w * w;
    if (this.push) this.pushed += size; if (this.holds.has('freno')) this.brake = Math.max(0, this.brake - size / (BRAKE * sr));
    const goal = this.goal(), pace = this.pace(), region = this.roll ?? this.loop, length = region ? region.to - region.from : 0;
    const k = 1 - Math.exp(-1 / (sr * (this.glide ? GLIDE : goal === 0 && !this.holds.size ? STOP : CATCH)));
    let { pos, v, fresh, shadow } = this;
    for (let i = from; i < end; i++) {
      if (hand) {
        let flow = 0; if (hand.left > 0) { hand.left--; flow = hand.step; hand.aim += flow; }
        v += w2 * (hand.aim - pos) + 2 * w * (flow - v);
      } else v += (goal - v) * k;
      const before = pos; pos += v;
      if (region && before < region.to && pos >= region.to) { this.pos = pos; this.v = v; this.leave(); this.fade(L, R, i, end); pos -= length; fresh = 0; if (hand) { hand.aim -= length; hand.origin -= length; } }
      if (shadow !== null) { const was = shadow; shadow += pace; if (this.loop && was < this.loop.to && shadow >= this.loop.to) shadow -= this.loop.to - this.loop.from; }
      const speed = v < 0 ? -v : v; let gain = speed * LOUD / ratio; if (gain > 1) gain = 1; if (fresh < RISE) gain *= ++fresh / RISE;
      if (gain > 0) read(track, before, v, speed, gain, L, R, i);
    }
    if (!hand && goal === 0 && Math.abs(v) < 0.0005 * ratio) v = 0;
    if (pos >= frames - 1) { pos = frames; if (!hand) { v = 0; if (this.playing && shadow === null) { this.playing = false; this.preview = false; this.ended = true; } } } else if (pos < -TURN * track.sr) { pos = -TURN * track.sr; if (hand) { hand.origin += pos - hand.aim; hand.aim = pos; hand.left = 0; } v = 0; }
    this.pos = pos; this.v = v; this.fresh = fresh; this.shadow = shadow === null ? null : Math.min(frames, shadow);
    if (this.glide && !hand && Math.abs(v - goal) < 0.15 * ratio) { this.glide = false; if (this.shadow !== null && !this.holds.size) this.back(); }
  }

  /** Lo que sonaba antes de un salto, apagándose. */
  fade(L, R, from, end) {
    const g = this.ghost, { track, v } = g, speed = Math.abs(v), loud = Math.min(1, speed * LOUD / track.ratio);
    for (let i = from; i < end && g.left > 0; i++, g.left--) { read(track, g.pos, v, speed, loud * g.left / FALL, L, R, i); g.pos += v; }
  }
}

/** Lee una muestra entre dos (curva de Hermite) y la suma. Si el disco va deprisa, hace la media de lo que pasa bajo la aguja. */
function read(track, pos, v, speed, gain, L, R, i) {
  const { left, right, frames } = track, taps = speed > 1.35 ? Math.min(8, Math.ceil(speed)) : 1; let l = 0, r = 0;
  for (let t = 0; t < taps; t++) {
    const p = taps > 1 ? pos + v * t / taps : pos, k = Math.floor(p), f = p - k; if (k < -2 || k >= frames + 1) continue;
    if (k > 0 && k + 2 < frames) {
      if (f === 0) { l += left[k]; r += right[k]; continue; }
      const f2 = f * f, f3 = f2 * f, a = -0.5 * f + f2 - 0.5 * f3, b = 1 - 2.5 * f2 + 1.5 * f3, c = 0.5 * f + 2 * f2 - 1.5 * f3, d = 0.5 * (f3 - f2);
      l += a * left[k - 1] + b * left[k] + c * left[k + 1] + d * left[k + 2]; r += a * right[k - 1] + b * right[k] + c * right[k + 1] + d * right[k + 2];
    } else { l += (left[k] ?? 0) * (1 - f) + (left[k + 1] ?? 0) * f; r += (right[k] ?? 0) * (1 - f) + (right[k + 1] ?? 0) * f; }
  }
  const g = gain / (32768 * taps); L[i] += l * g; R[i] += r * g;
}
return { TURN, Deck };
})();

const stripJs = (() => {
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

class Strip {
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
return { Strip };
})();

const fxJs = (() => {
// Eco y sala. Se les manda un poco de la canción y suman lo suyo a la salida; al soltarlos, lo que quede sonando se apaga solo.
const SIZE = 1 << 17, MASK = SIZE - 1; // 2,7 segundos de memoria
const FAINT = 6e-5;                     // por debajo de esto ya no se oye y se deja de calcular

class Echo {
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
class Room {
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
return { Echo, Room };
})();

const boothJs = (() => {
// La mesa entera: dos platos, sus canales, la palanca y los efectos. Recibe órdenes ['qué', plato, …] y devuelve sonido e informes.
const { Deck } = deckJs;
const { Strip } = stripJs;
const { Echo, Room } = fxJs;
const { matchTempo, phaseGap } = gridJs;

const MOVES = ['repetir', 'freno', 'atras'], TONES = { agua: 'under', cortes: 'cuts', avion: 'jet' };
const REST = 0.3; // segundos que se sigue calculando un canal cuando su plato calla

/** Lo que deja pasar la palanca a cada lado, de −1 (todo el primero) a 1 (todo el segundo). «corte»: para rayar, abre de golpe. */
function crossGains(x, curve = 'mezcla') {
  if (curve === 'corte') return [Math.min(1, (1 - x) * 10), Math.min(1, (1 + x) * 10)];
  const turn = (x + 1) * Math.PI / 4; return [Math.max(0, Math.cos(turn)) ** 0.6, Math.max(0, Math.sin(turn)) ** 0.6].map((g) => (g < 1e-9 ? 0 : g));
}

class Booth {
  constructor(sr) {
    this.sr = sr; this.decks = [new Deck(sr), new Deck(sr)]; this.strips = [new Strip(sr), new Strip(sr)]; this.echoes = [new Echo(sr), new Echo(sr)]; this.room = new Room(sr); this.wet = [false, false];
    this.x = 0; this.curve = 'mezcla'; this.gains = crossGains(0); this.armed = [false, false]; this.ears = [false, false]; this.calm = [Infinity, Infinity]; this.loud = [0, 0]; this.views = new Map();
  }

  handle([what, d, ...rest]) {
    const deck = this.decks[d], own = this[`on_${what}`]; if (own) return own.call(this, d, ...rest);
    if (deck && ['pause', 'cueDown', 'cueUp', 'grab', 'drag', 'drop', 'seek', 'point', 'loopFor', 'unloop', 'setCue', 'shift'].includes(what)) deck[what](...rest);
  }
  on_load(d, track, options) { this.decks[d].load(track, options); this.strips[d].gain = track?.gain ?? 1; this.armed[d] = false; }
  on_play(d) { const deck = this.decks[d]; if (this.armed[d] && !deck.playing && this.decks[1 - d].playing) this.align(d); this.armed[d] = false; deck.play(); }
  on_tempo(d, tempo) { this.decks[d].tempo = tempo; this.armed[d] = false; }
  on_bend(d, way) { this.decks[d].bend(way); this.armed[d] = false; }
  on_knob(d, name, value) { if (['low', 'mid', 'high', 'filter', 'volume', 'gain'].includes(name)) this.strips[d][name] = value; }
  on_grid(d, grid) { const { track } = this.decks[d]; if (track) Object.assign(track, grid); }
  on_cross(_, x) { this.x = Math.min(1, Math.max(-1, x)); }
  on_curve(_, curve) { this.curve = curve; }
  on_slip(_, on) { for (const deck of this.decks) deck.slip = on; }
  on_snap(_, on) { for (const deck of this.decks) deck.snap = on; }
  on_ear(d, on) { this.ears[d] = on; }
  on_fx(d, name, on) {
    const deck = this.decks[d]; if (MOVES.includes(name)) return deck.hold(name, on); if (name in TONES) { this.strips[d][TONES[name]] = on; return; }
    if (name === 'eco') { if (on) this.echoes[d].start(0.75 * 60 / this.fold(deck.bpm ?? 120)); else this.echoes[d].stop(); }
    if (name === 'espacio') this.wet[d] = on;
  }
  fold(bpm) { while (bpm < 75) bpm *= 2; while (bpm > 160) bpm /= 2; return bpm; }

  /** Iguala el tempo con el otro plato y junta los golpes; si está parado, los juntará al ponerlo en marcha. */
  on_match(d) {
    const deck = this.decks[d], other = this.decks[1 - d]; if (!deck.track?.bpm || !other.track?.bpm || !other.playing) return;
    deck.tempo = matchTempo(deck.track.bpm, other.bpm); if (deck.playing) this.align(d); else this.armed[d] = true;
  }
  /** Si todavía no se oye, además hace coincidir los compases. */
  align(d) {
    const deck = this.decks[d], other = this.decks[1 - d], heard = deck.playing && this.loud[d] > 0.01;
    deck.shift(phaseGap(other.beat, deck.beat, other.bpm / deck.bpm, heard ? 1 : 4)); if (deck.playing && !deck.hand) deck.v = deck.goal();
  }

  /** Trozos de memoria para trabajar, uno por tamaño: pedirlos cada vez haría tropezar el sonido. */
  view(n) { if (!this.views.has(n)) this.views.set(n, Array.from({ length: 4 }, () => new Float32Array(n))); return this.views.get(n); }

  /** Escribe en L y R lo que sale por los altavoces y, si se le dan, en earL y earR lo que va a los auriculares. */
  render(L, R, n, earL, earR) {
    const [l, r, wl, wr] = this.view(n), to = crossGains(this.x, this.curve); L.fill(0); R.fill(0); earL?.fill(0); earR?.fill(0); wl.fill(0); wr.fill(0);
    for (let d = 0; d < 2; d++) {
      const deck = this.decks[d], strip = this.strips[d], from = this.calm[d] > 0 ? to[d] : this.gains[d], still = !deck.playing && !deck.hand && deck.v === 0 && deck.ghost.left <= 0;
      l.fill(0); r.fill(0); this.calm[d] = still ? this.calm[d] + n : 0;
      if (this.calm[d] > REST * this.sr) { deck.heard += n; this.loud[d] = 0; } else {
        const step = deck.track?.bpm ? deck.v / deck.track.sr * deck.track.bpm / 60 : 2 / this.sr, { beat } = deck; deck.render(l, r, n); strip.tone(l, r, n, beat, step);
        if (earL && this.ears[d]) for (let i = 0; i < n; i++) { earL[i] += l[i]; earR[i] += r[i]; }
        strip.fader(l, r, n); let top = 0;
        for (let i = 0; i < n; i++) { const g = from + (to[d] - from) * i / n; l[i] *= g; r[i] *= g; L[i] += l[i]; R[i] += r[i]; const a = Math.abs(l[i]); if (a > top) top = a; }
        this.loud[d] = Math.max(top, this.loud[d] * Math.exp(-n / (1.2 * this.sr)));
      }
      if (this.wet[d]) for (let i = 0; i < n; i++) { wl[i] += l[i]; wr[i] += r[i]; }
      this.echoes[d].process(l, r, L, R, n);
    }
    this.gains = to; this.room.on = this.wet[0] || this.wet[1]; this.room.process(wl, wr, L, R, n);
  }

  report() {
    return { decks: this.decks.map((deck, d) => { const { track } = deck, s = (frames) => frames / track.sr; return { loaded: Boolean(track), seconds: deck.seconds, speed: deck.speed, playing: deck.playing, preview: deck.preview, ended: deck.ended, hand: Boolean(deck.hand), sliding: deck.shadow !== null, tempo: deck.tempo, bpm: deck.bpm, beat: deck.beat, cue: track ? s(deck.cue) : 0, loop: deck.loop ? { from: s(deck.loop.from), to: s(deck.loop.to), beats: deck.loop.beats } : null, armed: this.armed[d], level: this.strips[d].peak(), loud: this.loud[d] }; }) };
  }
}
return { crossGains, Booth };
})();

const processorJs = (() => {
// La mesa, en el hilo de sonido. «npm run preparar» la junta con lo que usa en js/worklet.js: hay navegadores que ahí no entienden los import.
const { Booth } = boothJs;

const EVERY = 1024; // muestras entre informe e informe
class Cabina extends AudioWorkletProcessor {
  constructor() { super(); this.booth = new Booth(sampleRate); this.next = 0; this.port.onmessage = ({ data }) => { for (const order of data) this.booth.handle(order); }; }
  process(_, [main, ears]) {
    const n = main[0].length; this.booth.render(main[0], main[1] ?? main[0], n, ears?.[0], ears?.[1] ?? ears?.[0]);
    if (currentFrame >= this.next) { this.next = currentFrame + EVERY; this.port.postMessage({ at: (currentFrame + n) / sampleRate, ...this.booth.report() }); } return true;
  }
}
registerProcessor('cabina', Cabina);
return {  };
})();
