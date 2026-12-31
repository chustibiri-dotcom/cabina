// Un plato: la canción, el disco que se toca, el tempo, la marcha y los ocho botones.
import { TURN } from '../deck.js';
import { EFFECTS, LOOPS, RANGES, SIDES } from '../desk.js';
import { createSpin } from '../gesture.js';
import { keyName } from '../keys.js';
import { decimal, glyph, h, minutes, press, s, write } from './dom.js';
import { onDrag, onHold, onLong, onSlide, onTap } from './touch.js';

export const POINT_COLORS = ['r', 'y', 'v', 'l', 'z', 'p', 'n', 'c'], MODES = [['puntos', 'Puntos'], ['bucles', 'Bucles'], ['efectos', 'Efectos']];
const HUES = { r: '#FF5A47', n: '#FF9A2E', y: '#FFD23F', v: '#55CC88', z: '#62AEFF', p: '#FF8DC6', l: '#B790FF', c: '#FBF3E7' }, SIZE = 560, RIM = 146;
export const hue = (c) => HUES[c]; const beatsName = (b) => ({ 0.25: '¼', 0.5: '½' }[b] ?? String(b));

/** Los surcos: más claros donde la canción suena más. De fuera adentro, como en un disco de verdad. */
function engrave(canvas, wave) {
  const g = canvas.getContext('2d'), R = SIZE / 2; canvas.width = canvas.height = SIZE; g.translate(R, R); g.fillStyle = '#120E16'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); const inner = R * 0.37, rings = Math.floor((R - 8 - inner) / 1.6), n = wave?.low.length ?? 0; let seed = 7;
  for (let i = 0; i < rings; i++) { const from = Math.floor(i / rings * n), to = Math.max(from + 1, Math.floor((i + 1) / rings * n)); let e = 0.3; if (n) { let sum = 0, c = 0; for (let k = from; k < to; k += 5) { sum += Math.max(wave.low[k], wave.mid[k]); c++; } e = sum / c / 255; } seed = (seed * 16807) % 2147483647; g.strokeStyle = `rgba(255,240,255,${(0.03 + 0.2 * Math.min(1, e * 1.5) * (0.55 + 0.45 * seed / 2147483647)).toFixed(3)})`; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, R - 8 - i * 1.6, 0, 7); g.stroke(); }
}

export function createDeckView({ d, app }) {
  const { desk, engine } = app, needle = app.needles[d], mine = desk.decks[d], side = d ? 'b' : 'a', name = SIDES[d]; let mode = d ? 'bucles' : 'puntos', shape = '', seen = { wave: undefined, points: '', left: '', lit: false };
  const art = h('span', { class: 'art' }), title = h('b'), word = h('span', { class: 'left-word' }), rest = h('span'), left = h('small', null, word, rest), bpm = h('b'), key = h('small'), pace = h('small', { class: 'pace' });
  const head = h('button', { type: 'button', class: 'head', onclick: () => app.openCrate(d) }, art, h('span', { class: 'name' }, title, left), h('span', { class: 'bpm' }, bpm, h('span', null, key, pace)));

  // —— El disco ——
  const go = s('circle', { class: 'go', cx: 150, cy: 150, r: RIM, pathLength: 100, 'stroke-dasharray': '0 100' }), marks = s('g'), ring = s('svg', { class: 'ring', viewBox: '0 0 300 300', 'aria-hidden': 'true' }, s('circle', { cx: 150, cy: 150, r: RIM }), go, marks);
  const vinyl = h('canvas', { class: 'vinyl', width: SIZE, height: SIZE, 'aria-hidden': 'true' }), label = h('div', { class: 'label', 'aria-hidden': 'true' }), note = h('span', { class: 'note' }), disc = h('div', { class: 'disc', role: 'img', 'aria-label': `Disco ${name}: arrástralo con el dedo para rayar` }, ring, vinyl, h('i', { class: 'shine' }), label, note);
  onDrag(disc, (e) => {
    if (!mine.song) { app.openCrate(d); return null; } const b = disc.getBoundingClientRect(), hub = { x: b.left + b.width / 2, y: b.top + b.height / 2, radius: b.width / 2 }; if (Math.hypot(e.clientX - hub.x, e.clientY - hub.y) > hub.radius * 1.04) return null;
    const spin = createSpin(hub, e.clientX, e.clientY); app.grab(d); return { move(m) { app.drag(d, spin(m.clientX, m.clientY)); }, end: () => app.drop(d) };
  });
  const nudge = (way, text, sign) => onHold(h('button', { type: 'button', class: `nudge ${way}`, 'aria-label': text }, glyph(way)), () => { desk.bend(d, sign); app.did('bend', d); }, () => desk.bend(d, 0));

  // —— Tempo ——
  const cap = h('div', { class: 'cap' }), twin = h('i', { class: 'twin' }), rail = h('div', { class: 'rail' }, h('i', { class: 'zero' }), twin, cap), wide = h('button', { type: 'button', class: 'wide', 'aria-label': 'Recorrido del tempo', onclick: () => { desk.range(d, RANGES[mine.range === RANGES[0] ? 1 : 0]); } });
  const tempo = onSlide(h('div', { class: 'tempo-rail' }, rail), { span: () => rail.clientHeight, get: () => desk.at(d), set: (v) => { desk.slide(d, v); app.did('tempo', d); }, label: `Tempo del plato ${name}`, text: () => (desk.bpm(d) ? `${decimal(desk.bpm(d))} golpes por minuto` : `${decimal((mine.tempo - 1) * 100)} %`) });
  const zone = h('div', { class: 'zone' }, disc, nudge('back', `Frenar un poco el plato ${name}`, -1), nudge('push', `Empujar un poco el plato ${name}`, 1), h('div', { class: 'tempo' }, h('small', { 'aria-hidden': 'true' }, '+'), tempo, h('small', { 'aria-hidden': 'true' }, '–'), wide));

  // —— Marcha ——
  const cue = onHold(h('button', { type: 'button', class: 'key cue', 'aria-label': `Cue del plato ${name}: vuelve al principio y, si lo mantienes, suena` }, 'CUE'), () => { desk.cueDown(d); app.wake(); }, () => desk.cueUp(d));
  const play = onTap(h('button', { type: 'button', class: 'key play' }, glyph('play')), () => { if (!desk.toggle(d)) app.openCrate(d); app.did('play', d); app.wake(); }), sync = onTap(h('button', { type: 'button', class: 'key sync', 'aria-label': `Cuadrar el plato ${name} con el otro` }, 'Cuadrar'), () => { if (desk.match(d)) app.did('match', d); app.wake(); });

  // —— Puntos, bucles y efectos ——
  const tabs = MODES.map(([id, text]) => h('button', { type: 'button', 'data-mode': id, onclick: () => setMode(id) }, text)), modes = h('div', { class: 'modes', role: 'group', 'aria-label': `Botones del plato ${name}` }, tabs), pads = h('div', { class: 'pads' }); let keys = [];
  function setMode(id) { mode = id; build(); }
  function build() {
    for (const t of tabs) press(t, t.dataset.mode === mode); for (const n of [...mine.held]) desk.fx(d, n, false);
    if (mode === 'puntos') keys = Array.from({ length: 8 }, (_, i) => { const b = h('button', { type: 'button', class: 'pad' }); onTap(b, () => { const was = desk.point(d, i); if (was === 'salta') app.did('point', d, i); if (was === 'guarda') app.say('Punto guardado. Mantenlo pulsado para cambiarlo.'); app.wake(); }); onLong(b, () => { if (mine.points[i]) app.openPoint(d, i); }); return b; });
    else if (mode === 'bucles') keys = LOOPS.map((beats) => onTap(h('button', { type: 'button', class: 'pad', 'aria-label': `Bucle de ${beatsName(beats)} ${beats > 1 ? 'golpes' : 'golpe'}` }, beatsName(beats)), () => { desk.loop(d, beats); app.did('loop', d, beats); app.wake(); }));
    else keys = EFFECTS.map(([id, text]) => onHold(h('button', { type: 'button', class: 'pad fx' }, text), () => { desk.fx(d, id, true); app.did('fx', d, id); app.wake(); }, () => desk.fx(d, id, false)));
    pads.replaceChildren(...keys); shape = ''; paintPads();
  }
  function paintPads() {
    const loop = desk.loopOn(d), now = JSON.stringify([mode, mine.points, loop, [...mine.held], Boolean(mine.song)]); if (now === shape) return; shape = now;
    keys.forEach((b, i) => {
      const point = mode === 'puntos' ? mine.points[i] : null, on = mode === 'puntos' ? Boolean(point) : mode === 'bucles' ? loop === LOOPS[i] : mine.held.has(EFFECTS[i][0]); b.classList.toggle('on', on); b.disabled = !mine.song;
      if (mode === 'puntos') { write(b, point?.name ?? '+'); b.setAttribute('aria-label', point ? `Ir a ${point.name}` : `Guardar aquí el punto ${i + 1}`); b.dataset.c = POINT_COLORS[i]; } else { press(b, on); b.dataset.c = mode === 'bucles' ? 'v' : 'y'; }
    });
  }

  const glow = h('i'), el = h('section', { class: `deck ${side}`, 'aria-label': `Plato ${name}` }, h('div', { class: 'back', 'aria-hidden': 'true' }, glow), head, zone, h('div', { class: 'go-row' }, cue, play, sync), modes, pads);
  build();

  /** Ha cambiado algo de lo que hay puesto. */
  function paint() {
    const { song, loading } = mine, own = desk.bpm(d), other = desk.bpm(1 - d); write(title, loading ? loading.name : song?.name ?? 'Elige un disco'); write(word, song && !loading ? 'quedan ' : ''); if (loading) write(rest, `${loading.step || 'Abriendo'}…`); else if (!song) write(rest, 'Toca aquí para abrir la maleta'); seen.left = '';
    write(bpm, own ? decimal(own) : song ? '—' : ''); write(key, song ? keyName(song.key, song.minor) : ''); const off = (mine.tempo - 1) * 100; write(pace, song && Math.abs(off) > 0.04 ? `${off > 0 ? '+' : '–'}${decimal(Math.abs(off))} %` : ''); play.classList.toggle('soon', Boolean(loading?.go)); write(note, loading?.go ? 'Arranca en cuanto esté' : loading ? 'Poniendo el disco…' : song ? '' : 'Elige un disco');
    el.classList.toggle('empty', !song); el.classList.toggle('busy', Boolean(loading)); const cover = app.cover(song); if (seen.cover !== cover) { seen.cover = cover; art.replaceChildren(); label.replaceChildren(h('b')); if (cover) { art.append(h('img', { src: cover, alt: '' })); label.prepend(h('img', { src: cover, alt: '' })); } }
    if (seen.wave !== mine.wave) { seen.wave = mine.wave; engrave(vinyl, mine.wave); } cap.style.top = `${50 - desk.at(d) * 50}%`; tempo.say(); write(wide, `±${Math.round(mine.range * 100)}`);
    const match = own && other ? (other / mine.grid.bpm - 1) / mine.range : null; twin.hidden = match === null || Math.abs(match) > 1; if (!twin.hidden) twin.style.top = `${50 - match * 50}%`;
    const points = JSON.stringify([song?.seconds, mine.points]); if (points !== seen.points) { seen.points = points; marks.replaceChildren(...(song ? mine.points.map((p, i) => p && s('circle', { cx: 150, cy: 150, r: RIM, pathLength: 100, 'stroke-dasharray': '1.300 98.700', 'stroke-dashoffset': (0.65 - p.at / song.seconds * 100).toFixed(2), style: `stroke:${HUES[POINT_COLORS[i]]};stroke-width:12` })).filter(Boolean) : [])); }
    paintPads();
  }
  /** En cada dibujo de la pantalla. */
  function frame() {
    const r = engine.report.decks[d], { song } = mine, at = needle.shown, loud = song ? Math.min(1, Math.max(0, (r.loud - 0.04) / 0.36)) : 0; const turn = `rotate(${(at / TURN * 360 % 360).toFixed(2)}deg)`; vinyl.style.transform = turn; label.style.transform = turn; glow.style.opacity = loud.toFixed(2); const lit = seen.lit ? loud > 0.4 : loud > 0.6; if (lit !== seen.lit) { seen.lit = lit; el.classList.toggle('lit', lit); }
    if (song && !mine.loading) { const text = minutes((song.seconds - at) / mine.tempo); if (text !== seen.left) { seen.left = text; write(rest, text); } const part = (Math.min(1, at / song.seconds) * 100).toFixed(1); if (part !== seen.part) { seen.part = part; go.setAttribute('stroke-dasharray', `${part} 100`); } }
    const on = desk.playing(d); if (on !== seen.on) { seen.on = on; play.replaceChildren(glyph(on ? 'pause' : 'play')); play.setAttribute('aria-label', on ? `Parar el plato ${name}` : `Poner en marcha el plato ${name}`); } paintPads(); cue.classList.toggle('on', r.preview);
  }
  return { el, paint, frame, setMode, get mode() { return mode; } };
}
