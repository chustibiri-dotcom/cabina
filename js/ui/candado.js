// El teclado de cuatro cifras del candado.
import { glyph, h } from './dom.js';
import { openSheet } from './sheet.js';

/** `onfull(código)` se llama con las cuatro cifras puestas y contesta si se queda (true) o hay que borrar. */
function keypad(onfull) {
  let typed = ''; const dots = Array.from({ length: 4 }, () => h('i')), row = h('div', { class: 'dots4', 'aria-hidden': 'true' }, dots), heard = h('p', { class: 'unseen', role: 'status' }), paint = () => { dots.forEach((dot, i) => dot.classList.toggle('on', i < typed.length)); heard.textContent = `${typed.length} de 4 cifras`; };
  const put = (n) => { if (typed.length >= 4) return; typed += n; paint(); if (typed.length === 4) setTimeout(() => { if (!onfull(typed)) { row.classList.remove('no'); void row.offsetWidth; row.classList.add('no'); } typed = ''; paint(); }, 130); }, wipe = () => { typed = typed.slice(0, -1); paint(); };
  const key = (n) => h('button', { type: 'button', onclick: () => put(n) }, n), el = h('div', { class: 'pin' }, row, heard, h('div', { class: 'digits' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(key), h('span'), key('0'), h('button', { type: 'button', 'aria-label': 'Borrar una cifra', onclick: wipe }, glyph('left'))));
  return { el, press: (e) => { if (/^\d$/.test(e.key)) put(e.key); else if (e.key === 'Backspace') wipe(); } };
}

/** Pide el código y, si es bueno, sigue con lo que se iba a hacer. */
export function askPin(app, reason, act) {
  const { lock } = app, sheet = openSheet({ title: 'Solo para mayores' }), note = h('p', { class: 'center' }, `${reason}: hace falta el código.`);
  const pad = keypad((pin) => { if (lock.check(pin)) { sheet.close(); act(); return true; } const { wait } = lock; note.className = 'center error'; note.textContent = wait ? `Demasiados intentos. Espera ${wait} segundos.` : 'Ese no es.'; return false; }); sheet.dialog.addEventListener('keydown', pad.press);
  const forgot = h('details', null, h('summary', null, 'He olvidado el código'), h('p', { class: 'hint' }, 'Se puede quitar, pero se borrará también la clave de Venice de este dispositivo. Habrá que volver a ponerla.'), h('button', { type: 'button', class: 'danger', onclick: () => { lock.forget(); sheet.close(); app.say('Candado quitado. La clave de Venice también se ha borrado.'); } }, glyph('trash'), 'Quitar el código y la clave'));
  sheet.body.append(note, pad.el, forgot);
}

/** Pone un código nuevo: hay que escribirlo dos veces. `ondone(puesto)`. */
export function choosePin(app, ondone = () => {}) {
  let first = null, set = false; const sheet = openSheet({ title: 'Candado', onclose: () => ondone(set) }), note = h('p', { class: 'center', role: 'status' }, 'Elige cuatro cifras.');
  const pad = keypad((pin) => { if (first === null) { first = pin; note.className = 'center'; note.textContent = 'Otra vez, para no equivocarse.'; return true; } if (pin !== first) { first = null; note.className = 'center error'; note.textContent = 'No coinciden. Empieza de nuevo.'; return false; } set = app.lock.set(pin); sheet.close(); app.say('Candado puesto.'); return true; }); sheet.dialog.addEventListener('keydown', pad.press);
  sheet.body.append(note, pad.el, h('p', { class: 'hint center' }, 'Se pedirá para crear con inteligencia artificial, cambiar la clave de Venice y borrar canciones, sonidos o sesiones.'));
}
