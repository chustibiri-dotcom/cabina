import test from 'node:test';
import assert from 'node:assert/strict';
import { keyName, wheel, blend } from '../js/keys.js';

test('los tonos se dicen como aquí', () => { assert.equal(keyName(9, true), 'La m'); assert.equal(keyName(0, false), 'Do'); assert.equal(keyName(10, false), 'Si♭'); assert.equal(keyName(null), ''); });
test('la rueda pone cerca los que comparten notas', () => {
  assert.equal(wheel(9, true), 8); assert.equal(wheel(0, false), 8); assert.equal(wheel(4, true), 9); assert.equal(wheel(7, false), 9); assert.equal(wheel(2, true), 7); assert.equal(new Set(Array.from({ length: 12 }, (_, k) => wheel(k, true))).size, 12);
});
test('dice si dos canciones se llevan bien', () => {
  const am = { key: 9, minor: true }, c = { key: 0, minor: false }, em = { key: 4, minor: true }, dm = { key: 2, minor: true }, gsm = { key: 8, minor: true };
  assert.equal(blend(am, am), 'igual'); assert.equal(blend(am, c), 'igual'); assert.equal(blend(am, em), 'cerca'); assert.equal(blend(dm, am), 'cerca'); assert.equal(blend(am, gsm), 'lejos'); assert.equal(blend({ key: 1, minor: true }, { key: 6, minor: true }), 'cerca'); assert.equal(blend(am, { key: null }), null);
});
test('subir el tempo sube el tono, y eso cuenta', () => { const am = { key: 9, minor: true }; assert.equal(blend(am, { key: 8, minor: true }, 2 ** (1 / 12)), 'igual'); assert.equal(blend(am, am, 1.01), 'igual'); });
