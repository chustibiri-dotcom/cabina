// Prepara la mesa para un reto: qué suena, por dónde y qué hay descolocado.
import { matchTempo } from './grid.js';

const HOUSE = ['neon', 'satelite'], REACH = 0.075; // los de la casa, que combinan, y cuánto se puede cambiar el tempo sin ampliar el recorrido
const OFF = 0.045, ASIDE = 0.3; // lo que se separan los tempos y los golpes (en tiempos) para que haya algo que arreglar
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** `on`: qué platos suenan. `apart`: «nada» (cuadrados), «tempo» o «golpes». `x`: la palanca. */
export async function setStage({ desk, engine, wait = pause }, { on, apart, x } = {}) {
  if (!on) return; const bpm = (d) => desk.decks[d].grid?.bpm ?? null, until = async (ok, ms = 1500) => { for (let t = 0; t < ms && !ok(); t += 40) await wait(40); };
  const pair = () => bpm(0) && bpm(1) && Math.abs(matchTempo(bpm(1), bpm(0)) - 1) <= REACH; for (const d of [0, 1]) if (desk.playing(d)) desk.toggle(d);
  if (on[1] ? !pair() : !bpm(0)) await Promise.all(HOUSE.map((id, d) => desk.load(d, id, { sure: true })));
  for (const d of [0, 1]) { if (!desk.decks[d].song) continue; engine.send('unloop', d); for (const name of ['low', 'mid', 'high', 'filter']) desk.knob(d, name, 0); desk.knob(d, 'volume', 1); desk.tempo(d, 1); const { points } = desk.decks[d]; engine.send('seek', d, (points.find((p) => p?.name === 'Ritmo') ?? points[1] ?? points.find(Boolean))?.at ?? 0); }
  if (x !== undefined) desk.cross(x); if (!on[0]) return; desk.toggle(0); if (!on[1]) return; await until(() => engine.report.decks[0].playing);
  if (apart === 'tempo') { const same = matchTempo(bpm(1), bpm(0)); desk.tempo(1, same + (same > 1 ? -OFF : OFF)); desk.toggle(1); return; }
  desk.match(1); desk.toggle(1); if (apart === 'golpes') { await until(() => desk.gap().state === 'clavado'); engine.send('shift', 1, ASIDE); }
}
