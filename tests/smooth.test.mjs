import test from 'node:test';
import assert from 'node:assert/strict';
import { createSmooth } from '../js/smooth.js';

test('el reloj del dibujo va liso aunque el de audio avance a saltos', () => {
  const smooth = createSmooth(), step = 0.0213; let before = null, worst = 0, errors = [];
  for (let i = 0; i < 600; i++) { const wall = 10 + i / 60, audio = Math.floor(wall / step) * step - 7, t = smooth(audio, wall); if (i > 120) { const d = t - before; worst = Math.max(worst, Math.abs(d - 1 / 60)); errors.push(t - (wall - 7)); } before = t; }
  assert.ok(worst < 0.0015, `tirón de ${worst}`); assert.ok(errors.every((e) => Math.abs(e) < 0.025));
});
test('nunca va hacia atrás', () => { const smooth = createSmooth(); let before = -1; for (let i = 0; i < 400; i++) { const wall = i / 60, t = smooth(Math.floor(wall * 40) / 40 + (i % 7) * 0.001, wall); assert.ok(t >= before); before = t; } });
test('si el audio se para o salta, lo sigue enseguida', () => {
  const smooth = createSmooth(); for (let i = 0; i < 100; i++) smooth(5 + i / 60, i / 60); assert.ok(Math.abs(smooth(9, 101 / 60) - 9) < 0.01, 'salto hacia delante');
  let t; for (let i = 0; i < 120; i++) t = smooth(9, 101 / 60 + i / 60); assert.ok(t - 9 < 0.09, `parado: ${t}`);
});
