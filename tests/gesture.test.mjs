import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpin, createSlide, createTaps } from '../js/gesture.js';
import { TURN } from '../js/deck.js';

const on = (a, r) => [100 + r * Math.cos(a), 100 + r * Math.sin(a)];
test('una vuelta entera del dedo es una vuelta del disco, hacia los dos lados', () => {
  for (const way of [1, -1]) { const spin = createSpin({ x: 100, y: 100, radius: 90 }, ...on(0, 60)); let by; for (let i = 1; i <= 90; i++) by = spin(...on(way * i * 2 * Math.PI / 90, 60)); assert.ok(Math.abs(by - way * TURN) < 1e-9, by); }
});
test('cerca del centro el disco no se vuelve loco', () => { const spin = createSpin({ x: 100, y: 100, radius: 90 }, 103, 100); let far = 0; for (const [x, y] of [[97, 101], [102, 98], [99, 103], [101, 97]]) far = Math.max(far, Math.abs(spin(x, y))); assert.ok(far < TURN / 6, far); });
test('un mando se mueve con el dedo, no salta a donde se toca', () => {
  const slide = createSlide({ value: 0.2, min: -1, max: 1, span: 200 }); assert.equal(slide.to(0), 0.2); assert.ok(Math.abs(slide.to(50) - 0.7) < 1e-9); assert.equal(slide.to(400), 1); assert.ok(Math.abs(slide.to(380) - 0.8) < 1e-9, 'al volver responde enseguida'); assert.ok(slide.moved);
});
test('dos toques seguidos sin mover son «al centro»; si se ha movido, no', () => { let now = 0; const taps = createTaps(() => now); assert.equal(taps(false), false); now = 200; assert.equal(taps(false), true); now = 400; assert.equal(taps(false), false, 'hacen falta otros dos'); now = 1000; assert.equal(taps(false), false); now = 1100; assert.equal(taps(true), false); now = 1200; assert.equal(taps(false), false); });
