// Un plato: lee la canción a la velocidad y en el sentido que toque, muestra a muestra.
// Solo números: corre en el hilo de sonido, en la página o en las pruebas.
import { beatAt, timeOf, wrapBeat } from './grid.js';

/** Segundos de canción en una vuelta de disco (33 vueltas y un tercio por minuto). */
export const TURN = 1.8;
const GRIP = 150;                  // lo tensa que va la mano con el disco (1/s)
const CATCH = 0.02, STOP = 0.045, GLIDE = 0.3; // segundos: coger la marcha, pararse y seguir girando si se lanza
const FLUNG = 2;                   // velocidad de más con la que se entiende que lo han lanzado
const RISE = 32, FALL = 240;       // muestras de entrada y de salida en cada salto
const LOUD = 4;                    // por debajo de un cuarto de su velocidad, el disco suena más bajo, como con una aguja
const BRAKE = 0.9;                 // segundos que tarda «freno» en parar la canción
const CHUNK = 64;

export class Deck {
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
