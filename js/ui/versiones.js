// Lo que se crea para un botón suena al llegar, y se puede pedir otra versión hasta que guste. Se queda la que esté marcada.
import { h } from './dom.js';

/** `onchoose()`: se ha marcado otra. */
export function createVersions(app, slot, { onchoose = () => {} } = {}) {
  const { shots, engine } = app, before = shots.pads()[slot]?.id ?? null, list = []; let now = -1;
  const strip = h('div', { class: 'scroll', role: 'group', 'aria-label': 'Versiones' }), note = h('p', { class: 'hint', role: 'status' });
  function paint() {
    strip.replaceChildren(...[before ? 'Lo de antes' : 'Ninguna', ...list.map((_, i) => `Versión ${i + 1}`)].map((name, i) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(i - 1 === now), onclick: () => { engine.unlock(); choose(i - 1); } }, name)));
    const said = list[now]?.said; note.textContent = now >= 0 ? `Está en el botón ${slot + 1}${said ? `: «${said}»` : '.'}` : before ? 'En el botón está lo de antes.' : 'No se queda ninguna.'; requestAnimationFrame(() => { strip.scrollLeft = strip.scrollWidth; });
  }
  function choose(i, play = true) { now = i; const made = list[i]; shots.set(slot, made?.sound.id ?? before); app.repaint(); if (made && play) shots.listen(made.sound.id).catch((error) => app.say(error.message)); paint(); onchoose(); }
  return {
    strip, note, get any() { return list.length > 0; },
    /** Acaba de llegar. Si se está grabando la sesión, se pone pero no suena: se colaría. */ add(made) { list.push(made); choose(list.length - 1, !app.recording()); },
    /** Las que no se han elegido no se guardan. */ leave() { list.forEach(({ sound }, i) => { if (i !== now) shots.remove(sound.id); }); app.repaint(); },
  };
}
