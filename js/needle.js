// Dónde se dibuja la aguja de un plato. Casi siempre, donde suena; con el dedo encima, pegada al dedo, que el sonido llega unas centésimas después.
const BACK = 0.06; // segundos en volver con el sonido al soltar

export function createNeedle({ heard }) {
  let from = 0, by = 0, held = false, off = 0, last = 0, shown = 0;
  return {
    get held() { return held; }, get shown() { return shown; },
    grab() { from = shown; by = 0; held = true; }, move(seconds) { by = seconds; }, drop() { if (!held) return; held = false; off = shown - heard(); },
    /** @param now reloj, en segundos  @param t hora de audio para la que se dibuja */
    at(now, t) { const gap = Math.max(0, now - last); last = now; if (held) shown = Math.max(0, from + by); else { off = Math.abs(off) < 0.0005 ? 0 : off * Math.exp(-gap / BACK); shown = heard(t) + off; } return shown; },
  };
}
