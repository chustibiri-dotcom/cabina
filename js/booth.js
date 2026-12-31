// La mesa entera: dos platos, sus canales, la palanca y los efectos. Recibe órdenes ['qué', plato, …] y devuelve sonido e informes.
import { Deck } from './deck.js';
import { Strip } from './strip.js';
import { Echo, Room } from './fx.js';
import { matchTempo, phaseGap } from './grid.js';

const MOVES = ['repetir', 'freno', 'atras'], TONES = { agua: 'under', cortes: 'cuts', avion: 'jet' };
const REST = 0.3; // segundos que se sigue calculando un canal cuando su plato calla

/** Lo que deja pasar la palanca a cada lado, de −1 (todo el primero) a 1 (todo el segundo). «corte»: para rayar, abre de golpe. */
export function crossGains(x, curve = 'mezcla') {
  if (curve === 'corte') return [Math.min(1, (1 - x) * 10), Math.min(1, (1 + x) * 10)];
  const turn = (x + 1) * Math.PI / 4; return [Math.max(0, Math.cos(turn)) ** 0.6, Math.max(0, Math.sin(turn)) ** 0.6].map((g) => (g < 1e-9 ? 0 : g));
}

export class Booth {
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
