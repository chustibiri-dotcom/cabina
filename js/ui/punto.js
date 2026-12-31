// Un punto de la canción: su nombre, moverlo o quitarlo.
import { h, glyph, minutes, press } from './dom.js';
import { openSheet } from './sheet.js';

const NAMES = ['Entrada', 'Intro', 'Estrofa', 'Subida', 'Estribillo', 'Drop', 'Puente', 'Voz', 'Salida'];

export function openPoint(app, d, i) {
  const { desk } = app, deck = desk.decks[d], point = () => deck.points[i]; if (!point()) return; const sheet = openSheet({ title: point().name, done: 'Listo' });
  const input = h('input', { type: 'text', id: 'point-name', maxlength: 16, autocomplete: 'off', enterkeyhint: 'done', value: point().name, oninput: () => name(input.value), onkeydown: (e) => { if (e.key === 'Enter') sheet.close(); } }), chips = NAMES.map((n) => h('button', { type: 'button', class: 'chip', onclick: () => { input.value = n; name(n); } }, n)), where = h('p', { class: 'hint' });
  function name(text) { desk.namePoint(d, i, text); sheet.title(point().name); paint(); } const paint = () => { chips.forEach((c) => press(c, c.textContent === point().name)); where.textContent = `Está en el ${minutes(point().at)} de «${deck.song.name}».`; };
  sheet.body.append(h('div', { class: 'field' }, h('label', { for: 'point-name' }, 'Nombre'), input, h('div', { class: 'wrap' }, chips)), h('div', { class: 'field' }, where, h('button', { type: 'button', class: 'key', onclick: () => { desk.movePoint(d, i); paint(); app.say(`Movido al ${minutes(point().at)}.`); } }, 'Traerlo a donde va ahora la canción')),
    h('button', { type: 'button', class: 'danger', onclick: () => { const { name: was } = point(), undo = desk.clearPoint(d, i); sheet.close(); app.say(`«${was}» quitado`, { action: 'Deshacer', onaction: undo }); } }, glyph('trash'), 'Quitar este punto')); paint();
}
