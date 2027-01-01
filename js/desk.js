// La mesa vista desde la página: qué disco hay en cada plato, cómo están los mandos y qué se puede hacer. Manda las órdenes al motor.
import { matchTempo, phaseGap, nearestBeat } from './grid.js';

export const PADS = 8, LOOPS = [0.25, 0.5, 1, 2, 4, 8, 16, 32], RANGES = [0.08, 0.16], SIDES = ['naranja', 'azul'];
export const EFFECTS = [['eco', 'Eco'], ['repetir', 'Repetir'], ['freno', 'Freno'], ['atras', 'Atrás'], ['agua', 'Bajo el agua'], ['cortes', 'Cortes'], ['avion', 'Avión'], ['espacio', 'Espacio']];
const KNOBS = ['low', 'mid', 'high', 'filter'], CENTER = 0.05, NOTCH = 0.02; // lo cerca del centro que se clavan los mandos y el tempo
const CATCH = 0.1;                 // lo cerca que se clava el tempo en el del otro plato: con el dedo en un iPhone, unos tres píxeles
const TIGHT = 0.05, CLOSE = 0.15;  // tiempos de diferencia para «cuadrado» y «casi»
const SAME = 0.003;                // diferencia de tempo que todavía se da por igual
const PATIENCE = 10;               // informes que se espera a que la mesa haga lo que se le ha pedido

export function createDesk({ engine, crate, say = () => {}, onChange = () => {} }) {
  const decks = [0, 1].map(() => ({ song: null, wave: null, grid: null, points: Array(PADS).fill(null), loading: null, tempo: 1, range: RANGES[0], low: 0, mid: 0, high: 0, filter: 0, volume: 1, ear: false, held: new Set() })), want = [null, null], turns = [0, 0]; let x = 0, snap = true;
  const heard = (d) => engine.report.decks[d], clamp = (v, a, b) => Math.min(b, Math.max(a, v)), bpm = (d) => (decks[d].grid?.bpm ? decks[d].grid.bpm * decks[d].tempo : null), round = (v) => String(Math.round(v));
  const asList = (points) => Array.from({ length: PADS }, (_, i) => points?.[i] ?? null);

  /** `started`: se llama cuando de verdad empieza a cargar. */
  async function load(d, id, { at, sure = false, started = () => {} } = {}) {
    const deck = decks[d], song = crate.song(id), turn = ++turns[d];
    if (!sure && heard(d).playing && heard(d).loud > 0.02) { say(`El plato ${SIDES[d]} está sonando.`, { action: 'Cambiar ya', onaction: () => load(d, id, { at, sure: true, started }) }); return false; }
    deck.loading = { id, name: song?.name ?? '', step: '' }; onChange(); started();
    try {
      const { track, wave } = await crate.open(id, (step) => { if (turn === turns[d]) { deck.loading.step = step; onChange(); } }); if (turn !== turns[d]) return false;
      const fresh = crate.song(id) ?? song, points = asList(crate.points(id)); engine.load(d, track, { at: at ?? points.find(Boolean)?.at ?? 0 });
      const { go } = deck.loading; Object.assign(deck, { song: fresh, wave, grid: { bpm: track.bpm, from: track.from }, points, loading: null }); want[d] = null;
      if (at === undefined) { for (const name of KNOBS) knob(d, name, 0); tempo(d, 1); } else engine.send('tempo', d, deck.tempo); if (go) run(d, true); onChange(); return true;
    } catch (error) { if (turn === turns[d]) { deck.loading = null; say(error.message); onChange(); } return false; }
  }
  /** Tras empezar el audio de nuevo: cada disco, donde iba. */
  const restore = (was) => Promise.all(was.map((r, d) => (r.loaded && decks[d].song ? load(d, decks[d].song.id, { at: r.seconds, sure: true }) : null)));

  const playing = (d) => want[d]?.on ?? (heard(d).playing && !heard(d).preview);
  function run(d, on) { engine.send(on ? 'play' : 'pause', d); want[d] = { on, left: PATIENCE }; }
  /** Marcha y pausa. Si el disco se está abriendo, se queda apuntado y arranca en cuanto está. */
  function toggle(d) { const { song, loading } = decks[d], on = !playing(d); if (loading && on) loading.go = !loading.go; else if (song) run(d, on); else return false; onChange(); return true; }
  /** Ha llegado un informe de la mesa. */
  function seen() { for (const d of [0, 1]) { const w = want[d]; if (w && (--w.left <= 0 || (heard(d).playing && !heard(d).preview) === w.on)) want[d] = null; } }

  function tempo(d, value) { const { range } = decks[d]; decks[d].tempo = clamp(value, 1 - range, 1 + range); engine.send('tempo', d, decks[d].tempo); onChange(); }
  function knob(d, name, value) { decks[d][name] = name === 'volume' ? clamp(value, 0, 1) : Math.abs(value) < CENTER ? 0 : clamp(value, -1, 1); engine.send('knob', d, name, decks[d][name]); onChange(); }
  /** En qué sitio de su recorrido iría al mismo tempo que el otro plato; null si no hay otro o no se llega. */
  function twin(d) { const mine = decks[d].grid?.bpm, other = bpm(1 - d), at = mine && other ? (matchTempo(mine, other) - 1) / decks[d].range : 2; return Math.abs(at) <= 1 ? at : null; }
  /** El tempo, movido a mano: se clava en el centro y en el del otro plato. */
  function slide(d, pos) { const same = twin(d), { range } = decks[d]; tempo(d, 1 + (Math.abs(pos) < NOTCH ? 0 : same !== null && Math.abs(pos - same) < CATCH ? same : clamp(pos, -1, 1)) * range); }
  function range(d, value) { decks[d].range = value; tempo(d, decks[d].tempo); }
  function noBeat(d) { say(`No encuentro el ritmo de «${decks[d].song.name}». Puedes marcarlo tú en la maleta.`); }

  function match(d) {
    const mine = decks[d], other = heard(1 - d); if (!mine.song) return false; if (!mine.grid.bpm) { noBeat(d); return false; }
    if (!other.playing || !other.bpm) { say('Pon en marcha el otro plato y vuelve a pulsar «Cuadrar».'); return false; }
    const ratio = matchTempo(mine.grid.bpm, other.bpm), off = Math.abs(ratio - 1); if (off > RANGES[1] + 0.001) { say(`Van a tempos muy distintos: ${round(mine.grid.bpm)} y ${round(other.bpm)}. Prueba con otra canción.`); return false; }
    if (off > mine.range) mine.range = RANGES[1]; mine.tempo = ratio; engine.send('match', d); onChange(); return true;
  }

  function keep(d) { const { song, points } = decks[d]; crate.setPoints(song.id, points); for (const deck of decks) if (deck.song?.id === song.id) deck.points = points; onChange(); }
  /** Salta a un punto; si está vacío, lo guarda aquí. Dice qué ha hecho. */
  function point(d, i) {
    const deck = decks[d]; if (!deck.song) return null; if (deck.points[i]) { engine.send('point', d, deck.points[i].at); want[d] = null; return 'salta'; }
    const at = spot(d); deck.points = deck.points.map((p, k) => (k === i ? { name: `Punto ${i + 1}`, at } : p)); keep(d); return 'guarda';
  }
  function clearPoint(d, i) { const deck = decks[d], was = deck.points[i], { id } = deck.song; const put = (value) => { const points = asList(crate.points(id)).map((p, k) => (k === i ? value : p)); crate.setPoints(id, points); for (const one of decks) if (one.song?.id === id) one.points = points; onChange(); }; put(null); return () => put(was); }

  const spot = (d) => { const deck = decks[d], now = Math.max(0, engine.seconds(d)); return snap && deck.grid.bpm ? Math.max(0, nearestBeat(deck.grid, now)) : now; }, change = (d, i, patch) => { const deck = decks[d]; if (!deck.points[i]) return; deck.points = deck.points.map((p, k) => (k === i ? { ...p, ...patch } : p)); keep(d); };
  function namePoint(d, i, name) { const clean = name.trim().slice(0, 16); if (clean) change(d, i, { name: clean }); }
  const movePoint = (d, i) => change(d, i, { at: spot(d) });

  function loop(d, beats) { if (!decks[d].song) return; if (!decks[d].grid.bpm) { noBeat(d); return; } engine.send('loopFor', d, beats); }
  function fx(d, name, on) { if (!decks[d].song) return; decks[d].held[on ? 'add' : 'delete'](name); engine.send('fx', d, name, on); onChange(); }

  /** Cómo van los golpes de un plato con los del otro. `beats`: lo que el azul se adelanta (o se atrasa, si es negativo). */
  function gap() {
    const [a, b] = engine.report.decks; if (!a.playing || !b.playing || !a.bpm || !b.bpm || a.preview || b.preview) return { state: 'solo', beats: 0 };
    const rate = matchTempo(b.bpm, a.bpm); if (Math.abs(rate - 1) > SAME) return { state: 'tempo', beats: 0, up: Math.sign(rate - 1), a: a.bpm, b: b.bpm };
    const beats = -phaseGap(a.beat, b.beat, a.bpm / b.bpm), far = Math.abs(beats); return { state: far <= TIGHT ? 'clavado' : far <= CLOSE ? 'casi' : 'lejos', beats };
  }

  return {
    decks, load, restore, playing, toggle, heard: seen, tempo, knob, range, match, point, clearPoint, namePoint, movePoint, loop, fx, gap, bpm,
    slide, twin, at: (d) => (decks[d].tempo - 1) / decks[d].range,
    cueDown: (d) => engine.send('cueDown', d), cueUp: (d) => engine.send('cueUp', d), bend: (d, way) => engine.send('bend', d, way), grab: (d) => engine.send('grab', d), drag: (d, by) => engine.send('drag', d, by), drop: (d) => engine.send('drop', d),
    /** Ir a otro sitio de la canción: si está sonando, sin perder el ritmo. */
    jump: (d, seconds) => { if (decks[d].song) engine.send(playing(d) ? 'point' : 'seek', d, Math.max(0, seconds)); },
    cross(value) { x = Math.abs(value) < CENTER ? 0 : clamp(value, -1, 1); engine.send('cross', null, x); onChange(); }, get x() { return x; },
    loopOn: (d) => heard(d).loop?.beats ?? null, ear(d, on) { decks[d].ear = on; engine.send('ear', d, on); onChange(); },
    get snap() { return snap; }, set snap(on) { snap = on; engine.send('snap', null, on); },
    regrid(id, grid) { decks.forEach((deck, d) => { if (deck.song?.id !== id) return; deck.song = crate.song(id) ?? deck.song; deck.grid = { ...grid }; engine.send('grid', d, { ...grid }); }); onChange(); },
    /** Han cambiado el nombre o los puntos de una canción. */
    refresh(id) { for (const deck of decks) if (deck.song?.id === id) { deck.song = crate.song(id) ?? deck.song; deck.points = asList(crate.points(id)); } onChange(); },
  };
}
