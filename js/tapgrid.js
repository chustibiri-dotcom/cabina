// Marcar el compás con el dedo: de unos cuantos toques, el tempo y dónde caen los golpes.
/** @param taps segundos de la canción en los que se ha tocado @returns {{ bpm: number, from: number } | null} */
export function tapGrid(taps) {
  if (taps.length < 5) return null; const gaps = taps.slice(1).map((t, i) => t - taps[i]).sort((a, b) => a - b), beat = gaps[gaps.length >> 1]; if (!(beat > 0.2 && beat < 2)) return null;
  const at = [0]; for (let i = 1; i < taps.length; i++) at.push(at[i - 1] + Math.max(1, Math.round((taps[i] - taps[i - 1]) / beat))); const n = taps.length, mx = at.reduce((s, v) => s + v, 0) / n, my = taps.reduce((s, v) => s + v, 0) / n; let xy = 0, xx = 0; for (let i = 0; i < n; i++) { xy += (at[i] - mx) * (taps[i] - my); xx += (at[i] - mx) ** 2; }
  const step = xy / xx, from = my - step * mx, off = Math.sqrt(taps.reduce((s, t, i) => s + (t - from - at[i] * step) ** 2, 0) / n); return off < beat * 0.12 && 60 / step >= 40 && 60 / step <= 240 ? { bpm: 60 / step, from } : null;
}
