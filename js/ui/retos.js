// El profesor: una línea arriba que dice qué hacer, señala dónde y se da cuenta de cuándo está hecho.
import { beatAt } from '../grid.js';
import { CHALLENGES, createChallenges } from '../retos.js';
import { setStage } from '../stage.js';
import { glyph, h, write } from './dom.js';
import { openSheet } from './sheet.js';

const find = (id) => CHALLENGES.find((x) => x.id === id);
/** Dónde está cada cosa que se señala. */
const PLACES = { play: '.play', sync: '.sync', tempo: '.tempo', disc: '.disc', pads: '.pads', loop4: '.pads .pad:nth-child(5)' };

export function createCoach(app) {
  const { desk, engine, needles, state, screen } = app, course = createChallenges({ saved: state.get('retos', []), save: (ids) => state.set('retos', ids) }), count = CHALLENGES.length; let shown = '', lit = [], show = '', busy = false, hello = !course.done.length && !state.get('saludo', false);
  const number = h('b', { class: 'n' }), text = h('span', { class: 'what' }), note = h('small'), fill = h('i'), bar = h('div', { class: 'part', 'aria-hidden': 'true' }, fill), lights = h('div', { class: 'beats', 'aria-hidden': 'true' }, [1, 2, 3, 4].map((n) => h('i', null, String(n))));
  const go = h('button', { type: 'button', class: 'key gold', onclick: () => begin(course.next()) }), close = h('button', { type: 'button', class: 'key x', 'aria-label': 'Cerrar', onclick: () => leave() }, glyph('close')), el = h('div', { class: 'coach', hidden: true }, number, h('p', { role: 'status' }, text, note), lights, go, close, bar);
  const button = h('button', { type: 'button', class: 'key', 'aria-label': 'Retos', onclick: open }, glyph('star'), h('span', null, 'Retos', h('small'))), tell = () => { button.lastChild.lastChild.textContent = course.done.length ? ` ${course.done.length}/${count}` : ''; };

  const spot = (at) => { const [side, what] = at.includes('.') ? at.split('.') : [null, at]; if (what === 'rec') return [app.tape.button]; if (what === 'cross') return [screen.querySelector('.cross .cap')]; if (what === 'low') return [screen.querySelectorAll('.row')[2].querySelector(`.knob.${side}`)]; const deck = screen.querySelector(`.deck.${side}`); return what === 'nudge' ? [...deck.querySelectorAll('.nudge')] : [deck.querySelector(PLACES[what])]; };
  /** Señala; si en el iPhone lo tapa otra pestaña, señala la pestaña. */
  function point(at, tab) { for (const x of lit) x.classList.remove('here'); lit = at.flatMap(spot).filter(Boolean).map((x) => (x.getClientRects().length || !tab ? x : screen.querySelector(`.tabs [data-value=${tab}]`))); for (const x of lit) x.classList.add('here'); }
  const side = (on) => { el.hidden = !on; screen.classList.toggle('coaching', on); };

  const world = () => ({ t: performance.now() / 1000, gap: desk.gap(), x: desk.x, recording: app.tape.on ? app.tape.seconds : null, decks: desk.decks.map(({ grid, low }, d) => { const r = engine.report.decks[d]; return { on: desk.playing(d), beat: grid?.bpm ? beatAt(grid, needles[d].shown) : 0, loop: r.loop?.beats ?? null, low, loud: r.loud }; }) });
  function paint(v) {
    const key = JSON.stringify([v.id, v.step, v.text, v.note, v.done, v.at]); if (key !== shown) {
      shown = key; side(true); el.classList.toggle('won', Boolean(v.done)); go.hidden = !v.done; number.replaceChildren(v.done ? glyph('star') : String(v.number));
      if (v.done) { const next = course.next(); write(text, v.all ? '¡Los nueve! Ya sabes mezclar.' : `¡Conseguido! Llevas ${course.done.length} de ${count}.`); write(note, next ? '' : 'Ahora, a tu aire.'); go.hidden = !next; go.replaceChildren(h('span', null, 'Siguiente')); point([]); tell(); } else { write(text, v.text); write(note, v.note ?? ''); if (v.show && show !== `${v.id}${v.step}`) { show = `${v.id}${v.step}`; app.reveal(v.show); } point(v.at, v.show); }
      note.hidden = !note.textContent; el.classList.toggle('noted', !note.hidden); lights.hidden = v.count === undefined || Boolean(v.done);
    }
    if (v.count !== undefined) [...lights.children].forEach((x, i) => x.classList.toggle('on', i === v.count)); fill.style.transform = `scaleX(${v.done ? 1 : (v.part ?? 0).toFixed(3)})`;
  }
  function frame() { if (busy) return; const was = course.id, v = course.look(world()); if (v) { paint(v); if (v.done && !screen.classList.contains('cheer') && was) cheer(v.id); } }
  let cheered = ''; function cheer(id) { if (cheered === id) return; cheered = id; screen.classList.add('cheer'); setTimeout(() => screen.classList.remove('cheer'), 1500); }

  async function begin(id) {
    if (busy || !id) return; const one = find(id); hello = false; state.set('saludo', true); busy = true; course.stop(); shown = show = cheered = ''; side(true); el.classList.remove('won', 'noted', 'hello'); point([]); number.textContent = String(CHALLENGES.indexOf(one) + 1); write(text, one.name); write(note, ''); note.hidden = go.hidden = lights.hidden = true; fill.style.transform = 'scaleX(0)';
    try { await engine.unlock(); await setStage(app, one.ready); if (app.tape.on && id === 'sesion') app.say('Ya estás grabando: párala y vuelve a empezar para que cuente.'); } catch { /* sin sonido no hay reto, pero se puede ver qué pide */ } busy = false; course.start(id); app.wake();
  }
  function leave() { if (hello) { hello = false; state.set('saludo', true); } course.stop(); shown = ''; point([]); side(false); el.classList.remove('hello'); }

  function open() {
    const next = course.next(), row = ({ id, name, learn }, i) => { const ok = course.done.includes(id); return h('button', { type: 'button', class: `step ${ok ? 'ok' : ''} ${id === next ? 'next' : ''}`, onclick: () => { sheet.close(); begin(id); } }, h('b', { class: 'n' }, ok ? glyph('check') : String(i + 1)), h('span', null, h('strong', null, name), h('small', null, learn)), h('span', { class: 'unseen' }, ok ? 'Hecho' : 'Por hacer')); };
    const sheet = openSheet({ title: 'Retos', tall: true }); sheet.body.append(h('p', { class: 'hint' }, course.done.length ? `Llevas ${course.done.length} de ${count}. Puedes repetir los que quieras.` : 'Nueve pasos cortos para aprender a mezclar, del primero al último.'), h('div', { class: 'steps' }, CHALLENGES.map(row)));
    if (next) sheet.foot.append(h('button', { type: 'button', class: 'key cream', onclick: () => { sheet.close(); begin(next); } }, `${course.done.length ? 'Seguir' : 'Empezar'}: ${find(next).name}`));
  }
  /** La primera vez se ofrece, sin tapar nada. */
  function welcome() { if (!hello) return; side(true); el.classList.add('hello'); number.replaceChildren(glyph('star')); write(text, '¿Primera vez? Aprende a mezclar con nueve retos.'); note.hidden = lights.hidden = true; go.hidden = false; go.replaceChildren(h('span', null, 'Empezar')); }
  tell(); return { el, button, frame, open, begin, leave, welcome, did(what, d, detail) { course.did(what, d, detail); }, get on() { return Boolean(course.id); }, get id() { return course.id; } };
}
