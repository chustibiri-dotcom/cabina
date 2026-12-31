import test from 'node:test';
import assert from 'node:assert/strict';
import { beatAt, timeOf, wrapBeat, nearestBeat, matchTempo, phaseGap } from '../js/grid.js';

test('de segundos a tiempos y al revés', () => {
  const grid = { bpm: 120, from: 0.25 };
  assert.equal(beatAt(grid, 0.25), 0); assert.equal(beatAt(grid, 2.25), 4); assert.equal(timeOf(grid, 4), 2.25); assert.equal(timeOf(grid, beatAt(grid, 7.1)), 7.1);
});
test('lo que falta para caer juntos va de menos medio tiempo a medio tiempo', () => {
  assert.ok(Math.abs(wrapBeat(3.1) - 0.1) < 1e-9); assert.ok(Math.abs(wrapBeat(3.9) + 0.1) < 1e-9); assert.equal(wrapBeat(4), 0); assert.ok(Math.abs(wrapBeat(-0.2) + 0.2) < 1e-9);
});
test('el tiempo más cercano', () => {
  assert.equal(nearestBeat({ bpm: 120, from: 0 }, 1.2), 1); assert.equal(nearestBeat({ bpm: 120, from: 0 }, 1.3), 1.5); assert.equal(nearestBeat({ bpm: 120, from: 0.1 }, 0.9, 4), 0.1); assert.equal(nearestBeat({ bpm: 120, from: 0.1 }, 1.4, 4), 2.1);
});
test('para igualar tempos se busca el camino más corto, también al doble o a la mitad', () => {
  assert.equal(matchTempo(120, 126), 1.05); assert.equal(matchTempo(90, 180), 1); assert.equal(matchTempo(174, 88), 176 / 174); assert.equal(matchTempo(126, 120), 120 / 126);
});
test('cuánto hay que mover el segundo plato para que sus golpes caigan con los del primero', () => {
  assert.ok(Math.abs(phaseGap(10.2, 3.1) - 0.1) < 1e-9); assert.ok(Math.abs(phaseGap(10.95, 3.05) + 0.1) < 1e-9);
  // El primero va al doble: con que el segundo caiga en uno de cada dos golpes, vale.
  assert.ok(Math.abs(phaseGap(7.2, 3.5, 2) - 0.1) < 1e-9);
  // El primero va a la mitad.
  assert.ok(Math.abs(phaseGap(3.55, 7, 0.5) - 0.1) < 1e-9);
  // Con compases: el uno con el uno.
  assert.ok(Math.abs(phaseGap(8.1, 5.1, 1, 4) + 1) < 1e-9);
});
