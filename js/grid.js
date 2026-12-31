// Cuentas de tiempos. Una rejilla es { bpm, from }: el tempo y el segundo en el que cae el primer tiempo fuerte.
export const beatAt = ({ bpm, from }, seconds) => (seconds - from) * bpm / 60;
export const timeOf = ({ bpm, from }, beat) => from + beat * 60 / bpm;
const wrap = (x, every) => { const r = x - Math.round(x / every) * every; return r === 0 ? 0 : r; };
/** Lo que falta (o sobra) para caer en un tiempo: de −0,5 a 0,5. */
export const wrapBeat = (x) => wrap(x, 1);
export const nearestBeat = (grid, seconds, every = 1) => timeOf(grid, Math.round(beatAt(grid, seconds) / every) * every);

/** Por cuánto hay que multiplicar el tempo `mine` para que cuadre con `theirs`, a su paso, al doble o a la mitad. */
export function matchTempo(mine, theirs) {
  return [1, 0.5, 2].map((k) => theirs * k / mine).reduce((a, b) => (Math.abs(Math.log(b)) < Math.abs(Math.log(a)) - 1e-9 ? b : a));
}

/**
 * Tiempos que hay que adelantar `mine` para que sus golpes caigan con los de `other`.
 * `pace`: golpes del otro por cada uno mío. `every`: 4 para que además coincida el principio del compás.
 */
export const phaseGap = (other, mine, pace = 1, every = 1) => (pace >= 1 ? wrap(other - pace * mine, every) / pace : wrap(other / pace - mine, every));
