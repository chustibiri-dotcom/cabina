// Los botones de sonidos, en dos tandas de ocho.
import { BANK, PADS } from '../shots.js';
import { glyph, h, icon } from './dom.js';
import { onLong, onTap } from './touch.js';

export function createPads({ app }) {
  const { shots, engine } = app; let bank = 0, shape = '';
  const keys = Array.from({ length: BANK }, (_, k) => { const el = h('button', { type: 'button', class: 'shot' }); onTap(el, () => app.hit(bank * BANK + k)); onLong(el, () => app.openShot(bank * BANK + k)); return el; });
  const turn = h('button', { type: 'button', class: 'bank', onclick: () => { bank = 1 - bank; paint(); } }, h('i'), h('i')), el = h('div', { class: 'shots', role: 'group', 'aria-label': 'Sonidos' }, keys.slice(0, 4), turn, keys.slice(4));
  function paint() {
    const list = shots.pads(), now = JSON.stringify([bank, list.map((x) => x && [x.id, x.name, x.icon, x.color])]); if (now === shape) return; shape = now; [...turn.children].forEach((dot, i) => dot.classList.toggle('on', i === bank)); turn.setAttribute('aria-label', `Ver los otros sonidos (tanda ${bank + 1} de ${PADS / BANK})`);
    keys.forEach((key, k) => { const i = bank * BANK + k, sound = list[i], voice = i === BANK - 1; key.dataset.c = sound?.color ?? (voice ? 'c' : ''); key.classList.toggle('free', !sound); key.setAttribute('aria-label', sound ? sound.name : voice ? 'Grabar mi voz' : `Poner un sonido en el botón ${i + 1}`); key.replaceChildren(sound || voice ? icon(sound?.icon ?? 'microphone') : glyph('plus'), h('span', null, sound?.name ?? (voice ? 'Mi voz' : 'Vacío')), h('i', { class: 'left' })); });
  }
  function frame() { keys.forEach((key, k) => { const id = `boton-${bank * BANK + k}`, part = engine.isShot(id) ? engine.shotPart(id) : null, on = part !== null; if (on || key.on) { key.on = on; key.classList.toggle('on', on); key.lastChild.style.transform = `scaleX(${on ? (1 - part).toFixed(3) : 0})`; } }); }
  paint(); return { el, paint, frame, reveal(i) { bank = Math.floor(i / BANK); paint(); } };
}
