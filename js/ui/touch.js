// Los dedos. En una mesa todo responde al apoyar el dedo, no al levantarlo, y cada dedo va a lo suyo.
import { createSlide, createTaps } from '../gesture.js';

const ECHO = 700; // ms en los que llega el clic que el navegador inventa después de cada toque
const ends = ['pointerup', 'pointercancel', 'lostpointercapture'];

/** Un botón que actúa al tocarlo. Teclado y VoiceOver llegan como un clic sin dedo delante. */
export function onTap(el, act) { let last = -Infinity; el.addEventListener('pointerdown', (e) => { if (e.button) return; last = performance.now(); act(e); }); el.addEventListener('click', (e) => { if (e.detail === 0 || performance.now() - last > ECHO) act(e); }); return el; }

/** Un botón que hace algo mientras se aprieta. */
export function onHold(el, start, stop) {
  let finger = null; el.addEventListener('pointerdown', (e) => { if (e.button || finger !== null) return; finger = e.pointerId; el.setPointerCapture(finger); el.classList.add('down'); start(e); }); const end = (e) => { if (e.pointerId !== finger) return; finger = null; el.classList.remove('down'); stop(e); }; for (const type of ends) el.addEventListener(type, end);
  let key = false; el.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !key) { key = true; e.preventDefault(); start(e); } }); const up = (e) => { if (key && (e.type === 'blur' || e.key === ' ' || e.key === 'Enter')) { key = false; stop(e); } }; el.addEventListener('keyup', up); el.addEventListener('blur', up); return el;
}

/** Seguir un dedo que se arrastra. `start(e)` devuelve { move(e), end(e) }. */
export function onDrag(el, start) { let finger = null, job = null; el.addEventListener('pointerdown', (e) => { if (e.button || finger !== null) return; job = start(e); if (!job) return; finger = e.pointerId; el.setPointerCapture(finger); e.preventDefault(); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === finger) job.move(e); }); const end = (e) => { if (e.pointerId !== finger) return; finger = null; job.end?.(e); job = null; }; for (const type of ends) el.addEventListener(type, end); return el; }

/**
 * Un mando: perilla, volumen, tempo o palanca. Se arrastra desde cualquier sitio, dos toques lo devuelven a su sitio y las flechas lo mueven.
 * `axis`: 'y' (arriba es más), 'x' o 'xy'. `span()`: píxeles de punta a punta. `seat`: dónde vuelve con dos toques. `jump(e)`: valor al que ir si se toca lejos del tirador.
 */
export function onSlide(el, { min = -1, max = 1, axis = 'y', span, get, set, seat = 0, label, text = (v) => String(Math.round(v * 100)), jump }) {
  const twice = createTaps(), say = (v) => { el.setAttribute('aria-valuenow', String(Math.round(v * 100) / 100)); el.setAttribute('aria-valuetext', text(v)); }, go = (v) => { set(v); say(get()); };
  for (const [k, v] of Object.entries({ role: 'slider', tabindex: 0, 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max, ...(axis === 'y' && { 'aria-orientation': 'vertical' }) })) el.setAttribute(k, v); say(get());
  onDrag(el, (e) => { const { clientX: x, clientY: y } = e, to = jump?.(e); if (to !== undefined && to !== null) go(to); const slide = createSlide({ value: get(), min, max, span: span() }); el.classList.add('down'); return { move: (m) => go(slide.to((axis !== 'x' ? y - m.clientY : 0) + (axis !== 'y' ? m.clientX - x : 0))), end: () => { el.classList.remove('down'); if (twice(slide.moved) && seat !== null) go(seat); } }; });
  el.addEventListener('keydown', (e) => { const step = (max - min) / 40, way = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (way) go(Math.min(max, Math.max(min, get() + way * step))); else if (e.key === 'Home') go(min); else if (e.key === 'End') go(max); else if (e.key === 'Enter' && seat !== null) go(seat); else return; e.preventDefault(); }); return Object.assign(el, { say: () => say(get()) });
}

/** Mantener pulsado para abrir lo que hay detrás. Se come lo que venga después. */
export function onLong(el, act, ms = 480) { let timer = 0, from = null; const stop = () => { clearTimeout(timer); from = null; }; el.addEventListener('pointerdown', (e) => { if (e.button) return; from = [e.clientX, e.clientY]; timer = setTimeout(() => { if (from) { stop(); act(e); } }, ms); }); el.addEventListener('pointermove', (e) => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) stop(); }); for (const type of ends) el.addEventListener(type, stop); el.addEventListener('contextmenu', (e) => { e.preventDefault(); }); return el; }
