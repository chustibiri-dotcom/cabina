// Cuentas de los gestos, sin pantalla de por medio.
import { TURN } from './deck.js';

const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** Un dedo sobre el disco. Devuelve los segundos de canción que lleva movidos desde que se apoyó. */
export function createSpin({ x, y, radius }, x0, y0) {
  const hub = radius * 0.3; let px = x0 - x, py = y0 - y, turned = 0; // más cerca del centro que esto, un milímetro sería media vuelta
  return (nx, ny) => {
    const qx = nx - x, qy = ny - y, near = Math.min(Math.hypot(px, py), Math.hypot(qx, qy));
    turned += near >= hub ? wrap(Math.atan2(qy, qx) - Math.atan2(py, px)) : (px * qy - py * qx) / (hub * hub); px = qx; py = qy; return turned / (2 * Math.PI) * TURN;
  };
}

/** Un mando que se arrastra: el valor se mueve lo que se mueve el dedo. `span`: píxeles de punta a punta. */
export function createSlide({ value, min, max, span }) {
  let at = value, last = 0; const slide = { moved: false, to(px) { if (Math.abs(px) > 4) slide.moved = true; at = Math.min(max, Math.max(min, at + (px - last) / span * (max - min))); last = px; return at; } }; return slide;
}

/** Cuenta toques: devuelve true en el segundo de dos toques seguidos sin arrastrar. */
export function createTaps(clock = () => performance.now(), within = 320) { let last = -Infinity; return (moved) => { const now = clock(), twice = !moved && now - last < within; last = moved || twice ? -Infinity : now; return twice; }; }
