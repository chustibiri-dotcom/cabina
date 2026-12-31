import test from 'node:test';
import assert from 'node:assert/strict';
import { Echo, Room } from '../js/fx.js';
import { SR, rms, peak } from './helpers.mjs';

const run = (unit, x, each) => { const L = new Float32Array(x.length), R = new Float32Array(x.length); for (let i = 0; i < x.length; i += 128) { each?.(i / SR); unit.process(x.subarray(i, i + 128), x.subarray(i, i + 128), L.subarray(i, i + 128), R.subarray(i, i + 128), Math.min(128, x.length - i)); } return [L, R]; };
const click = (seconds) => { const x = new Float32Array(seconds * SR); for (let i = 0; i < 600; i++) x[i] = Math.sin(i * 0.12) * Math.exp(-i / 200); return x; };

test('el eco repite a su tiempo, cada vez más flojo', () => {
  const echo = new Echo(SR); echo.start(0.375); const [L] = run(echo, click(3)), at = (n) => rms(L, n * 18000 - 100, n * 18000 + 900);
  assert.ok(at(1) > 0.05); for (let n = 2; n < 6; n++) assert.ok(at(n) < at(n - 1) && at(n) > at(n - 1) * 0.3, `vuelta ${n}: ${at(n)} tras ${at(n - 1)}`); assert.ok(rms(L, 8000, 17000) < 0.001);
});
test('al soltar, lo que ya sonaba se apaga solo y no entra nada nuevo', () => {
  const echo = new Echo(SR); const x = new Float32Array(SR * 12); for (let i = 0; i < x.length; i++) x[i] = 0.3 * Math.sin(i * 0.05); echo.start(0.25); const [L] = run(echo, x, (t) => { if (t > 1) echo.stop(); }); assert.ok(rms(L, 60000, 70000) > 0.02); assert.ok(peak(L, SR * 11) < 0.002);
});
test('sin pulsarlo no hace nada', () => { const [L] = run(new Echo(SR), click(1)); assert.equal(peak(L), 0); });
test('la sala deja una cola larga que se apaga', () => {
  const room = new Room(SR); room.on = true; const [L, R] = run(room, click(6)), part = (t) => rms(L, t * SR, (t + 0.2) * SR); assert.ok(part(0.2) > 0.004, `${part(0.2)}`); assert.ok(part(1) < part(0.2) * 0.8); assert.ok(part(5) < part(0.2) * 0.02); let same = 0; for (let i = 9600; i < 48000; i += 50) same += Math.abs(L[i] - R[i]) < 1e-6 ? 1 : 0; assert.ok(same < 20, 'los dos lados suenan igual');
});
test('la sala no se dispara con un sonido seguido', () => { const room = new Room(SR); room.on = true; const x = new Float32Array(SR * 8); for (let i = 0; i < x.length; i++) x[i] = 0.4 * Math.sin(i * 0.03); const [L] = run(room, x); assert.ok(peak(L) < 1.2, `${peak(L)}`); });
