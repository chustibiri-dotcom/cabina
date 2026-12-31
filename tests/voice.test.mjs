import test from 'node:test';
import assert from 'node:assert/strict';
import { dress, trackPitch, VOICE_EFFECTS } from '../js/voice.js';
import { SR, hz, rms, peak, pitch, cents, strength } from './helpers.mjs';

/** Una «voz»: pulsos por un filtro de vocal, con el tono que se le pida. */
function hum(midi, seconds, sr = SR) {
  const n = Math.round(seconds * sr), x = new Float32Array(n), f = hz(midi); let phase = 0, a1 = 0, a2 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) { phase += f / sr; let e = 0; if (phase >= 1) { phase -= 1; e = 1; } const p = e + (a1 * 2 * 0.985 * Math.cos(2 * Math.PI * 650 / sr) - 0.97 * a2); a2 = a1; a1 = p; const q = p + (b1 * 2 * 0.98 * Math.cos(2 * Math.PI * 1150 / sr) - 0.96 * b2); b2 = b1; b1 = q; x[i] = q; }
  const top = peak(x); for (let i = 0; i < n; i++) x[i] *= 0.4 / top * Math.min(1, i / 800, (n - i) / 800); return x;
}
/** Una toma: silencio, un «hola» y silencio. */
const take = (midi = 57, seconds = 1.5) => { const x = new Float32Array(Math.round((seconds + 1.4) * SR)); x.set(hum(midi, seconds), Math.round(0.8 * SR)); return x; };
const middle = (x) => x.subarray(Math.round(0.6 * SR), Math.round(0.6 * SR) + 9000), of = (effect, midi) => dress(take(midi), SR, effect).channels;

test('sigue el tono de una voz, también si es ronca', () => {
  const { at } = trackPitch(hum(57.4, 2), SR); assert.ok(Math.abs(cents(at[at.length >> 1], hz(57.4))) < 10); let seed = 7, phase = 0, length = 1, force = 1, a1 = 0, a2 = 0; const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5, f0 = hz(57);
  const x = Float32Array.from({ length: 2 * SR }, () => { phase += f0 * length / SR; let e = 0; if (phase >= 1) { phase -= 1; e = force; length = 1 + random() * 0.08; force = 1 + random() * 1.2; } const p = e + a1 * 2 * 0.985 * Math.cos(2 * Math.PI * 650 / SR) - 0.97 * a2; a2 = a1; a1 = p; return p * 0.05; }), rough = trackPitch(x, SR).at; assert.ok(rough.filter((f) => f && Math.abs(cents(f, f0)) < 110).length / rough.length > 0.7);
});

test('cada efecto empieza en cuanto empieza la voz y sale sin errores, a buen volumen', () => {
  for (const [id] of VOICE_EFFECTS) { const channels = of(id); assert.equal(channels.length, 2); for (const x of channels) { assert.ok(x.every(Number.isFinite), id); assert.ok(peak(x) <= 1, id); assert.ok(rms(x, Math.round(0.1 * SR), SR) > 0.04, `${id}: ${rms(x, Math.round(0.1 * SR), SR)}`); assert.ok(Math.abs(x.at(-1)) < 0.004, `${id} acaba en ${x.at(-1)}`); } assert.ok(channels[0].length < 5 * SR, id); }
});

test('Grave baja, Aguda sube y Robot no sigue el tono de la voz', () => {
  const f = (effect, midi = 57) => pitch(middle(of(effect, midi)[0]), SR, 50, 900); assert.ok(f('grave') < hz(57) * 0.75, `${f('grave')}`); assert.ok(f('aguda') > hz(57) * 1.35, `${f('aguda')}`); const robot = (midi) => strength(middle(of('robot', midi)[0]), hz(midi)); assert.ok(robot(61.5) < 0.3 * strength(middle(of('normal', 61.5)[0]), hz(61.5)));
});

test('Eco y Estadio siguen sonando al callarse; Normal, no', () => { const after = (effect) => { const [x] = of(effect); return rms(x, Math.round(1.75 * SR), Math.round(2.2 * SR)) || 0; }; assert.ok(after('eco') > 0.01, `${after('eco')}`); assert.ok(after('estadio') > 0.01, `${after('estadio')}`); assert.ok(after('normal') < 0.001); });

test('Radio quita los graves', () => { const low = (effect) => { const x = middle(of(effect, 45)[0]); return (strength(x, hz(45)) + strength(x, 2 * hz(45))) / rms(x); }; assert.ok(low('radio') < 0.25 * low('normal')); });

test('si no se ha oído nada, lo dice', () => assert.throws(() => dress(Float32Array.from({ length: 2 * SR }, (_, i) => 0.0002 * Math.sin(i * 1.7)), SR, 'normal'), /No se ha oído/));
