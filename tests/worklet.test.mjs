import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { worklet } from '../herramientas/preparar.mjs';
import { clicks, peak, SR } from './helpers.mjs';

const saved = await readFile(new URL('../js/worklet.js', import.meta.url), 'utf8').catch(() => '');
/** El hilo de sonido de mentira: sin import, como en los navegadores viejos. */
function thread(code) { let made; const posts = [], world = { sampleRate: SR, currentFrame: 0, Float32Array, Float64Array, Int16Array, AudioWorkletProcessor: class { constructor() { this.port = { postMessage: (m) => posts.push(m), onmessage: null }; } }, registerProcessor: (name, C) => { assert.equal(name, 'cabina'); made = C; } }; vm.runInNewContext(code, world); return { unit: new made(), posts, world }; }

test('js/worklet.js está al día (si no, npm run preparar)', async () => { assert.equal(saved, await worklet()); });
test('es un archivo suelto: no pide nada a nadie', () => { assert.doesNotMatch(saved, /^\s*(import|export)\b/m); });
test('en el hilo de sonido suena y cuenta por dónde va', () => {
  const { unit, posts, world } = thread(saved), track = clicks(3), out = () => [new Float32Array(128), new Float32Array(128)]; unit.port.onmessage({ data: [['load', 0, { ...track, gain: 1 }, {}], ['play', 0]] }); let top = 0;
  for (let i = 0; i < 400; i++) { const main = out(), ears = out(); assert.equal(unit.process([], [main, ears]), true); top = Math.max(top, peak(main[0])); world.currentFrame += 128; }
  assert.ok(top > 0.4, `pico ${top}`); assert.ok(posts.length > 40 && posts.length < 60, `${posts.length} informes`); const last = posts.at(-1); assert.ok(Math.abs(last.decks[0].seconds - last.at) < 0.01, `${last.decks[0].seconds} y ${last.at}`); assert.equal(last.decks[1].loaded, false);
});
test('una salida de un solo canal no lo tumba', () => { const { unit } = thread(saved); assert.equal(unit.process([], [[new Float32Array(128)], []]), true); });
