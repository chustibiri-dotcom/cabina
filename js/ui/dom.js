// Ayudas para construir la pantalla. Todo el texto entra como texto, nunca como HTML.
const SVG = 'http://www.w3.org/2000/svg';
export const $ = (selector, root = document) => root.querySelector(selector);

/** h('button', { class: 'key', onclick }, 'Texto') */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value); else if (key === 'value') el.value = value; else if (key === 'style') el.style.cssText = value; else el.setAttribute(key, value === true ? '' : value); // como atributo, la política de seguridad no deja poner estilos
  }
  el.append(...children.flat(3).filter((c) => c !== undefined && c !== null && c !== false)); return el;
}
/** Lo mismo, para dibujos SVG. */
export function s(tag, props, ...children) { const el = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(props ?? {})) if (key === 'style') el.style.cssText = value; else if (value !== undefined && value !== null && value !== false) el.setAttribute(key, value); el.append(...children.flat(3).filter(Boolean)); return el; }
const drawing = (symbol, cls) => s('svg', { class: cls, 'aria-hidden': 'true' }, s('use', { href: `#${symbol}` }));
/** Dibujo de un botón de sonido. */ export const icon = (id) => drawing(`i-${id}`, 'icon');
/** Símbolo de la propia app. */ export const glyph = (name) => drawing(`g-${name}`, 'glyph');
export const press = (el, on) => { const v = String(Boolean(on)); if (el.getAttribute('aria-pressed') !== v) el.setAttribute('aria-pressed', v); };
/** Cambia un texto solo si es otro: tocar la página en cada dibujo cuesta. */
export const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };

export const decimal = (v, n = 1) => v.toFixed(n).replace('.', ',');
/** «1:05» */ export const minutes = (v) => { const t = Math.max(0, Math.round(v)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
/** «3,2 s» o «1:05» */ export const clock = (v) => (v === null || v === undefined ? '' : v < 9.95 ? `${decimal(v)} s` : v < 59.5 ? `${Math.round(v)} s` : minutes(v));

/** Interruptor con texto. */
export function toggle(label, checked, onchange, note) { const input = h('input', { type: 'checkbox', role: 'switch', checked, onchange: () => onchange(input.checked) }); return h('label', { class: 'switch' }, h('span', null, label, note && h('small', null, note)), input); }

/** Selector de una opción entre pocas. */
export function pick(options, value, onpick, props = {}) {
  const buttons = options.map(([id, ...content]) => h('button', { type: 'button', 'aria-pressed': String(id === value), 'data-value': id, onclick: () => { set(id); onpick(id); } }, ...content)), set = (id) => buttons.forEach((b) => press(b, b.dataset.value === String(id)));
  return Object.assign(h('div', { ...props, class: `pick ${props.class ?? ''}`, role: 'group' }, buttons), { set });
}

/** En el iPhone un deslizador solo se mueve si se agarra por el tirador. Así responde en cualquier punto; el <input> sigue ahí para el teclado y VoiceOver. */
export function slider({ min, max, step, value, label, oninput, onchange, ...rest }) {
  const paint = () => input.style.setProperty('--v', `${((input.value - min) / (max - min)) * 100}%`), input = h('input', { type: 'range', class: 'slider', min, max, step, 'aria-label': label, value, ...rest, oninput: () => { paint(); oninput?.(Number(input.value)); }, onchange: () => onchange?.(Number(input.value)) }), area = h('div', { class: 'range' }, input); paint();
  const move = (e) => { const b = area.getBoundingClientRect(), before = input.value; input.value = min + Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)) * (max - min); if (input.value !== before) input.dispatchEvent(new Event('input')); }; let held = false;
  area.addEventListener('pointerdown', (e) => { if (e.button) return; held = true; area.setPointerCapture(e.pointerId); move(e); }); area.addEventListener('pointermove', (e) => { if (held) move(e); }); for (const type of ['pointerup', 'pointercancel']) area.addEventListener(type, () => { if (held) { held = false; input.dispatchEvent(new Event('change')); } });
  return Object.assign(area, { set(v) { input.value = v; paint(); } });
}
export const loading = () => h('div', { class: 'loading', 'aria-label': 'Cargando' }, h('i'), h('i'), h('i'));
