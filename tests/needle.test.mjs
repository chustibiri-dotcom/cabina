import test from 'node:test';
import assert from 'node:assert/strict';
import { createNeedle } from '../js/needle.js';

test('lo que se ve sigue a lo que suena', () => { let at = 5; const needle = createNeedle({ heard: () => at }); assert.equal(needle.at(0), 5); at = 6; assert.equal(needle.at(1), 6); });
test('con el dedo encima, el disco va pegado al dedo aunque el sonido llegue tarde', () => {
  let at = 10; const needle = createNeedle({ heard: () => at }); needle.at(0); needle.grab(); assert.equal(needle.at(0.01), 10); needle.move(0.3); at = 10.05; assert.ok(Math.abs(needle.at(0.02) - 10.3) < 1e-9); assert.equal(needle.held, true); needle.move(-0.2); assert.ok(Math.abs(needle.at(0.03) - 9.8) < 1e-9);
});
test('al soltar vuelve con el sonido sin dar un salto', () => { let at = 10; const needle = createNeedle({ heard: () => at }); needle.at(0); needle.grab(); needle.move(0.4); needle.at(0.01); needle.drop(); let before = needle.at(0.02), worst = 0; assert.ok(Math.abs(before - 10.4) < 0.12); for (let i = 1; i < 60; i++) { at = 10 + i / 60; const now = needle.at(0.02 + i / 60); worst = Math.max(worst, Math.abs(now - before)); before = now; } assert.ok(worst < 0.12, worst); assert.ok(Math.abs(before - at) < 0.002); });
test('no se sale por delante del principio', () => { const needle = createNeedle({ heard: () => 0.1 }); needle.at(0); needle.grab(); needle.move(-3); assert.equal(needle.at(0.1), 0); });
