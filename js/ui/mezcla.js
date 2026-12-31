// El mezclador: si los golpes caen juntos, los volúmenes, las perillas y la palanca.
import { SIDES } from '../desk.js';
import { decimal, glyph, h, press, write } from './dom.js';
import { onSlide, onTap } from './touch.js';

const KNOBS = [['high', 'Agudos'], ['mid', 'Medios'], ['low', 'Graves'], ['filter', 'Filtro']];
/** Qué hacer para que cuadre, en pocas palabras. */
export function advice({ state, beats, up }) {
  if (state === 'solo') return ['Pon en marcha los dos platos', '']; if (state === 'tempo') return [up > 0 ? 'El azul va más lento' : 'El azul va más rápido', up > 0 ? 'Súbele el tempo' : 'Bájale el tempo'];
  if (state === 'clavado') return ['¡Cuadrado!', '']; return [state === 'casi' ? 'Casi…' : beats > 0 ? 'El azul va adelantado' : 'El azul va atrasado', beats > 0 ? 'Frénalo un poco' : 'Empújalo un poco'];
}

export function createMixer({ app }) {
  const { desk, engine } = app, seen = {};
  const word = h('b'), more = h('small'), dot = h('i'), meet = h('div', { class: 'meet' }, h('p', null, word, more), h('div', { class: 'track', 'aria-hidden': 'true' }, dot));

  const vols = [0, 1].map((d) => { const fill = h('i'), cap = h('div', { class: 'cap' }), bar = h('div', { class: 'bar' }, fill), box = h('div', { class: `vol ${d ? 'b' : 'a'}` }, bar, h('div', { class: 'way' }, cap)); onSlide(box, { min: 0, max: 1, span: () => bar.clientHeight, get: () => desk.decks[d].volume, set: (v) => desk.knob(d, 'volume', v), seat: 1, label: `Volumen del plato ${SIDES[d]}`, text: (v) => `${Math.round(v * 100)} %` }); return { box, fill, cap, level: 0 }; });
  const knobs = [0, 1].map((d) => KNOBS.map(([id, text]) => { const hand = h('i'), el = h('div', { class: `knob ${d ? 'b' : 'a'}` }, hand); onSlide(el, { axis: 'xy', span: () => 170, get: () => desk.decks[d][id], set: (v) => { desk.knob(d, id, v); app.did('knob', d, id); }, label: `${text} del plato ${SIDES[d]}`, text: (v) => (v ? `${Math.round(v * 100)} %` : 'en su sitio') }); return { id, el, d }; }));
  const ears = [0, 1].map((d) => onTap(h('button', { type: 'button', class: `ear ${d ? 'b' : 'a'}`, 'aria-label': `Escuchar el plato ${SIDES[d]} en los auriculares` }, glyph('headphones')), () => desk.ear(d, !desk.decks[d].ear)));
  const eq = h('div', { class: 'eq' }, h('div', { class: 'side' }, vols[0].box, ears[0]), h('div', { class: 'knobs' }, KNOBS.map(([, text], i) => h('div', { class: 'row' }, knobs[0][i].el, h('span', null, text), knobs[1][i].el))), h('div', { class: 'side' }, vols[1].box, ears[1]));

  const cap = h('div', { class: 'cap' }), rail = h('div', { class: 'rail' }, cap), cross = h('div', { class: 'cross' }, rail);
  onSlide(cross, { axis: 'x', span: () => rail.clientWidth, seat: null, get: () => desk.x, set: (v) => { desk.cross(v); app.did('cross'); }, label: 'Palanca entre los dos platos', text: (v) => (v < -0.95 ? 'solo el naranja' : v > 0.95 ? 'solo el azul' : v ? `${Math.round(Math.abs(v) * 100)} % hacia el ${SIDES[v < 0 ? 0 : 1]}` : 'en medio'), jump(e) { const b = rail.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 2 - 1; return Math.abs(x - desk.x) * b.width / 2 > 44 ? Math.min(1, Math.max(-1, x)) : null; } });

  function paint() {
    for (const row of knobs) for (const { id, el, d } of row) { const v = desk.decks[d][id]; if (seen[`${id}${d}`] === v) continue; seen[`${id}${d}`] = v; el.style.setProperty('--t', `${v * 135}deg`); el.style.setProperty('--from', `${Math.min(0, v) * 135}deg`); el.style.setProperty('--span', `${Math.abs(v) * 135}deg`); el.say(); }
    for (const [d, v] of vols.entries()) { v.cap.style.top = `${(1 - desk.decks[d].volume) * 100}%`; v.box.say(); press(ears[d], desk.decks[d].ear); } cap.style.left = `${(desk.x + 1) * 50}%`; cross.say();
  }
  function frame(gap) {
    for (const [d, v] of vols.entries()) { const now = Math.min(1, (engine.report.decks[d].level ?? 0) ** 0.7), next = now > v.level ? now : v.level * 0.9 + now * 0.1; if (Math.abs(next - v.level) > 0.004 || next !== v.drawn) { v.level = v.drawn = next; v.fill.style.transform = `scaleY(${next.toFixed(3)})`; } }
    const { state, beats, a, b } = desk.gap(), [text, todo] = advice(desk.gap()); if (state !== seen.state) { seen.state = state; meet.dataset.state = state; } write(word, text); write(more, state === 'tempo' ? `${decimal(b)} y ${decimal(a)}. ${todo}` : todo);
    const at = state === 'solo' || state === 'tempo' ? 0 : beats * 2; if (Math.abs(at - (seen.at ?? 9)) > 0.004) { seen.at = at; dot.style.left = `${(at + 1) * 50}%`; }
  }
  return { meet, eq, cross, paint, frame };
}
