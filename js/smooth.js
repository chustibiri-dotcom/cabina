// El reloj de audio avanza a saltos (cada 3, 10 o 20 ms, según el aparato) y el dibujo tiene que ir liso.
const LOST = 0.08; // segundos: con más diferencia que esta, algo se ha parado o ha saltado

/** @returns (audio, pared) → hora de audio, en segundos, sin escalones. `pared` es un reloj que no se para nunca. */
export function createSmooth() {
  let gap = null, last = -Infinity;
  return (audio, wall) => {
    const now = audio - wall; if (gap === null || Math.abs(now - gap) > LOST) { gap = now; last = -Infinity; } else gap += (now - gap) * 0.04;
    last = Math.max(last, wall + gap); return last;
  };
}
