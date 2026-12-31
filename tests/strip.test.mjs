import test from 'node:test';
import assert from 'node:assert/strict';
import { Strip } from '../js/strip.js';
import { SR, rms, peak, jump, db } from './helpers.mjs';

const sine = (hz, seconds = 0.5, level = 0.4) => Float32Array.from({ length: seconds * SR }, (_, i) => level * Math.sin(2 * Math.PI * hz * i / SR));
/** Pasa un sonido por el canal en trozos de 128. `each(segundos)` mueve mandos por el camino. */
function through(strip, x, each, { beat = 0, step = 2 / SR } = {}) { const L = x.slice(), R = x.slice(); for (let i = 0; i < x.length; i += 128) { each?.(i / SR); strip.process(L.subarray(i, i + 128), R.subarray(i, i + 128), Math.min(128, x.length - i), beat + i * step, step); } return L; }
/** Cuánto sube o baja un tono, en decibelios, cuando ya se ha asentado. */
const change = (set, hz) => { const strip = new Strip(SR); Object.assign(strip, set); const x = sine(hz), y = through(strip, x); return db(rms(y, 14400) / rms(x, 14400)); };

test('con todo en su sitio no cambia nada', () => { for (const hz of [40, 120, 250, 600, 1500, 2500, 5000, 12000]) assert.ok(Math.abs(change({}, hz)) < 0.3, `${hz} Hz: ${change({}, hz)} dB`); });
test('cada mando se lleva lo suyo hasta el silencio y deja lo demás', () => {
  for (const [set, gone, kept] of [[{ low: -1 }, [50, 90], [1000, 8000]], [{ mid: -1 }, [800], [50, 9000]], [{ high: -1 }, [9000], [50, 800]]]) {
    for (const hz of gone) assert.ok(change(set, hz) < -26, `${JSON.stringify(set)} ${hz} Hz: ${change(set, hz)}`); for (const hz of kept) assert.ok(Math.abs(change(set, hz)) < 1.2, `${JSON.stringify(set)} ${hz} Hz: ${change(set, hz)}`);
  }
});
test('hacia arriba da seis decibelios', () => { assert.ok(Math.abs(change({ low: 1 }, 60) - 6) < 0.6); assert.ok(Math.abs(change({ high: 1 }, 10000) - 6) < 0.6); });
test('el filtro hacia la izquierda quita agudos y hacia la derecha, graves', () => {
  assert.ok(change({ filter: -0.6 }, 8000) < -24); assert.ok(Math.abs(change({ filter: -0.6 }, 60)) < 1.5); assert.ok(change({ filter: 0.6 }, 60) < -24); assert.ok(Math.abs(change({ filter: 0.6 }, 9000)) < 1.5); assert.ok(change({ filter: -1 }, 1000) < -30); assert.ok(change({ filter: 1 }, 1000) < -30);
});
test('el volumen y la ganancia de la canción', () => { assert.ok(Math.abs(change({ volume: 1 }, 1000)) < 0.3); assert.ok(Math.abs(change({ volume: 0.5 }, 1000) + 12) < 1); assert.ok(change({ volume: 0 }, 1000) < -90); assert.ok(Math.abs(change({ gain: 0.5 }, 1000) + 6) < 0.3); });
test('mover los mandos de golpe no chasquea', () => {
  const strip = new Strip(SR), x = sine(200, 1), y = through(strip, x, (t) => { strip.low = t > 0.3 ? -1 : 0; strip.filter = t > 0.5 ? (t > 0.7 ? 0.5 : -0.7) : 0; strip.volume = t > 0.85 ? 0 : 1; }); assert.ok(jump(y) < jump(x) * 2.2, `${jump(y)} frente a ${jump(x)}`);
});
test('bajo el agua se van los agudos y vuelve al soltar', () => { assert.ok(change({ under: true }, 5000) < -25); assert.ok(change({ under: true }, 100) > -4); const strip = new Strip(SR); strip.under = true; through(strip, sine(5000)); strip.under = false; const y = through(strip, sine(5000)); assert.ok(Math.abs(db(rms(y, 14400) / rms(sine(5000), 14400))) < 0.5); });
test('los cortes abren y cierran con el ritmo', () => {
  const strip = new Strip(SR); strip.cuts = true; const x = sine(1000, 2), y = through(strip, x, null, { step: 2 / SR }); // 120 por minuto: medio tiempo son 12000 muestras
  for (const beat of [1, 1.5, 2, 2.25]) { const at = beat * 24000; assert.ok(rms(y, at + 1200, at + 2600) > 0.2, `abierto en ${beat}`); assert.ok(rms(y, at + 3800, at + 5700) < 0.01, `cerrado tras ${beat}`); } assert.ok(jump(y) < 0.12);
});
test('el avión colorea el sonido sin dispararlo', () => { const strip = new Strip(SR); strip.jet = true; const noise = Float32Array.from({ length: SR }, (_, i) => 0.3 * Math.sin(i * i * 0.37)), y = through(strip, noise); assert.ok(peak(y) < 1); let differ = 0; for (let i = 0; i < SR; i += 97) differ += Math.abs(y[i] - noise[i]); assert.ok(differ / 494 > 0.05); });
test('mide lo que sale y se vacía al preguntarle', () => { const strip = new Strip(SR); through(strip, sine(1000, 0.2, 0.4)); strip.peak(); through(strip, sine(1000, 0.2, 0.4)); assert.ok(Math.abs(strip.peak() - 0.4) < 0.03); assert.equal(strip.peak(), 0); });
test('un canal en silencio se queda en silencio', () => { const strip = new Strip(SR); through(strip, sine(300)); const y = through(strip, new Float32Array(SR)); assert.ok(peak(y, 24000) < 1e-9); });
