import test from 'node:test';
import assert from 'node:assert/strict';
import { Booth, crossGains } from '../js/booth.js';
import { SR, ruler, tone, clicks, play, rms, peak, db, jump } from './helpers.mjs';

const near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} debería estar a menos de ${by} de ${b}`);
const set = (...orders) => { const booth = new Booth(SR); for (const order of orders) booth.handle(order); return booth; };
const gap = (booth) => { const [a, b] = booth.report().decks, x = b.beat - a.beat; return x - Math.round(x); };

test('la palanca: a un lado suena uno, al otro el otro y en medio los dos', () => {
  assert.deepEqual(crossGains(-1).map((x) => Math.round(x * 100)), [100, 0]); assert.deepEqual(crossGains(1).map((x) => Math.round(x * 100)), [0, 100]); const [a, b] = crossGains(0); near(a, b, 1e-9); assert.ok(a > 0.7 && a < 0.9);
  const [c, d] = crossGains(0.8, 'corte'); assert.equal(c, 1); assert.equal(d, 1); assert.equal(crossGains(1, 'corte')[0], 0);
});
test('cada plato lleva su canción', () => {
  const booth = set(['load', 0, tone(5, { hz: 200 })], ['load', 1, tone(5, { hz: 200 })], ['cross', null, -1], ['play', 1]); let [L] = play(booth, 0.5); assert.ok(peak(L) < 1e-6, 'el segundo suena con la palanca en el primero'); booth.handle(['play', 0]); [L] = play(booth, 0.5); near(rms(L, 9600), 0.5 / Math.SQRT2, 0.02);
});
test('el informe dice por dónde va cada uno', () => {
  const booth = set(['load', 0, ruler(20, { bpm: 126, from: 0.2 })], ['play', 0], ['tempo', 0, 1.02]); play(booth, 1); const { decks: [a, b] } = booth.report(); near(a.seconds, 1.02, 0.002); assert.equal(a.playing, true); near(a.bpm, 128.52, 0.01); assert.equal(b.loaded, false); near(a.speed, 1.02, 0.001); assert.doesNotThrow(() => structuredClone(booth.report()));
});
test('cuadrar: iguala el tempo y junta los golpes', () => {
  const booth = set(['load', 0, clicks(60, { bpm: 126, from: 0.1 })], ['load', 1, clicks(60, { bpm: 122, from: 0.33 })], ['play', 0]); play(booth, 3.21); booth.handle(['play', 1]); play(booth, 2.05); assert.ok(Math.abs(gap(booth)) > 0.02);
  booth.handle(['match', 1]); const { decks: [a, b] } = booth.report(); near(a.bpm, b.bpm, 1e-6); near(gap(booth), 0, 0.001); play(booth, 20); near(gap(booth), 0, 0.001, 'al cabo de veinte segundos'); near(booth.report().decks[1].bpm, 126, 1e-6);
});
test('cuadrar un plato que aún no se oye lo pone también en su compás', () => {
  const booth = set(['load', 0, clicks(60)], ['load', 1, clicks(60)], ['cross', null, -1], ['play', 0]); play(booth, 3.02); booth.handle(['play', 1]); play(booth, 1); booth.handle(['match', 1]); const [a, b] = booth.report().decks, x = b.beat - a.beat; near(x - Math.round(x / 4) * 4, 0, 0.001);
});
test('si se oye, solo se mueve lo justo', () => {
  const booth = set(['load', 0, clicks(60)], ['load', 1, clicks(60)], ['cross', null, 0], ['play', 0]); play(booth, 1.1); booth.handle(['play', 1]); play(booth, 1); const before = booth.report().decks[1].beat; booth.handle(['match', 1]); assert.ok(Math.abs(booth.report().decks[1].beat - before) <= 0.5); near(gap(booth), 0, 0.001);
});
test('cuadrar con el plato parado: al ponerlo en marcha entra a tiempo', () => {
  const booth = set(['load', 0, clicks(60, { bpm: 126 })], ['load', 1, clicks(60, { bpm: 120 })], ['play', 0]); play(booth, 5.3); booth.handle(['match', 1]); assert.equal(booth.report().decks[1].playing, false); play(booth, 1.13); booth.handle(['play', 1]); play(booth, 3); near(gap(booth), 0, 0.001); near(booth.report().decks[1].bpm, 126, 1e-6);
});
test('cuadrar con canciones al doble de velocidad', () => { const booth = set(['load', 0, clicks(60, { bpm: 170 })], ['load', 1, clicks(60, { bpm: 88 })], ['play', 0], ['play', 1]); play(booth, 2.2); booth.handle(['match', 1]); play(booth, 1); const [a, b] = booth.report().decks; near(b.bpm, 85, 1e-6); const x = a.beat - 2 * b.beat; near(x - Math.round(x), 0, 0.002); });
test('sin otra canción en marcha, cuadrar no hace nada', () => { const booth = set(['load', 1, clicks(20)], ['play', 1]); play(booth, 1); booth.handle(['match', 1]); near(booth.report().decks[1].tempo, 1, 0); });
test('tocar el tempo a mano deja de esperar al otro', () => { const booth = set(['load', 0, clicks(60, { bpm: 126 })], ['load', 1, clicks(60, { bpm: 120 })], ['play', 0]); play(booth, 5.3); booth.handle(['match', 1]); booth.handle(['tempo', 1, 1.01]); booth.handle(['play', 1]); near(booth.report().decks[1].seconds, 0, 1e-9); });
test('ecualizador, filtro y volumen van cada uno a su canal', () => {
  const booth = set(['load', 0, tone(9, { hz: 60 })], ['load', 1, tone(9, { hz: 60 })], ['play', 0], ['knob', 0, 'low', -1], ['cross', null, -1]); let [L] = play(booth, 1); assert.ok(rms(L, 24000) < 0.02); booth.handle(['knob', 0, 'low', 0]); [L] = play(booth, 1); assert.ok(rms(L, 24000) > 0.3); booth.handle(['knob', 0, 'volume', 0]); [L] = play(booth, 1); assert.ok(rms(L, 24000) < 1e-4);
});
test('el eco sigue sonando aunque se cierre la palanca', () => {
  const booth = set(['load', 0, clicks(20)], ['play', 0], ['cross', null, -1], ['fx', 0, 'eco', true]); play(booth, 2.1); booth.handle(['cross', null, 1]); const [L] = play(booth, 1); assert.ok(rms(L, 4800) > 0.004, `${rms(L, 4800)}`); booth.handle(['fx', 0, 'eco', false]); play(booth, 8); const [M] = play(booth, 0.5); assert.ok(peak(M) < 0.003);
});
test('los ocho efectos se encienden y se apagan sin chasquidos ni restos', () => {
  for (const name of ['eco', 'repetir', 'freno', 'atras', 'agua', 'cortes', 'avion', 'espacio']) {
    const booth = set(['load', 0, tone(30, { hz: 180, level: 0.4 })], ['seek', 0, 4], ['play', 0], ['cross', null, -1]); play(booth, 1); booth.handle(['fx', 0, name, true]); const [L] = play(booth, 0.8); booth.handle(['fx', 0, name, false]); const [M] = play(booth, 9); assert.ok(peak(L) < 1.3 && peak(M) < 1.3, `${name}: pico ${peak(L)} y ${peak(M)}`); assert.ok(Math.max(jump(L), jump(M)) < 0.05, `${name}: salto ${Math.max(jump(L), jump(M))}`);
    near(rms(M, 8.5 * SR), 0.4 / Math.SQRT2, 0.02, name); near(booth.report().decks[0].seconds, 14.8, 0.004, name);
  }
});
test('los auriculares oyen el plato que se elija aunque su palanca esté cerrada', () => {
  const booth = set(['load', 1, tone(9)], ['play', 1], ['cross', null, -1], ['ear', 1, true]); const n = 4800, buses = Array.from({ length: 4 }, () => new Float32Array(n)); for (let i = 0; i < n; i += 128) { const part = buses.map((x) => x.subarray(i, i + 128)); booth.render(part[0], part[1], part[0].length, part[2], part[3]); } assert.ok(peak(buses[0]) < 1e-6); assert.ok(rms(buses[2], 1000) > 0.2);
});
test('cambiar la rejilla en marcha no toca lo que suena', () => { const booth = set(['load', 0, tone(20)], ['play', 0]); play(booth, 1); booth.handle(['grid', 0, { bpm: 100, from: 0.4 }]); const [L] = play(booth, 0.5); assert.ok(jump(L) < 0.02); near(booth.report().decks[0].bpm, 100, 1e-9); });
test('una orden que no existe, o para un plato vacío, no rompe nada', () => { const booth = set(['play', 0], ['point', 1, 3], ['grab', 0], ['drag', 0, 1], ['drop', 0], ['loopFor', 1, 4], ['nada', 0], ['fx', 0, 'eco', true], ['match', 0], ['cueDown', 0], ['cueUp', 0]); const [L] = play(booth, 0.2); assert.equal(peak(L), 0); });
test('la mesa entera gasta poco: diez segundos en menos de uno y medio', () => {
  const booth = set(['load', 0, tone(40)], ['load', 1, tone(40)], ['tempo', 0, 1.02], ['play', 0], ['play', 1], ['fx', 0, 'eco', true], ['fx', 1, 'espacio', true], ['knob', 0, 'filter', -0.4]); const t = performance.now(); play(booth, 10); const spent = performance.now() - t; assert.ok(spent < 1500, `${Math.round(spent)} ms`);
});
