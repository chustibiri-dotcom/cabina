import test from 'node:test';
import assert from 'node:assert/strict';
import { createTakes } from '../js/takes.js';
import { createState } from '../js/state.js';
import { openStore } from '../js/store.js';
import { pullGrid, tapGrid } from '../js/tapgrid.js';
import { fakeDatabase } from './fakedb.mjs';

test('las sesiones se guardan con su audio, se renombran y se borran con vuelta atrás', async () => {
  const db = fakeDatabase(), store = await openStore({ database: db }), state = createState({ store, wait: 0 }); let t = 5; const takes = createTakes({ store, state, clock: () => ++t }), a = await takes.add({ bytes: new ArrayBuffer(4), mime: 'audio/mpeg', seconds: 61 }), b = await takes.add({ bytes: new ArrayBuffer(4), mime: 'audio/mpeg', seconds: 30 });
  assert.equal(a.name, 'Sesión 1'); assert.equal(b.name, 'Sesión 2'); assert.deepEqual(takes.all().map((x) => x.name), ['Sesión 2', 'Sesión 1']); takes.rename(a.id, ' Mi estreno '); assert.equal(takes.all()[1].name, 'Mi estreno'); takes.rename(a.id, ' '); assert.equal(takes.all()[1].name, 'Mi estreno'); const undo = takes.remove(b.id); assert.equal(takes.all().length, 1); undo(); assert.equal(takes.all().length, 2); assert.equal(takes.uses().length, 2); assert.ok(await store.getAudio(a.audio));
  await state.flush(); const again = createTakes({ store: await openStore({ database: db }), state: createState({ store: await openStore({ database: db }) }) }); assert.equal(again.all().length, 2);
});
test('lo guardado raro se ignora', async () => { const store = await openStore({ database: fakeDatabase() }), state = createState({ store }); state.set('takes', [null, { id: 1 }, { id: 't1', name: 'Bien', audio: 'a', seconds: 3, created: 1 }]); assert.deepEqual(createTakes({ store, state }).all().map((x) => x.name), ['Bien']); });

test('marcando el compás con el dedo sale el tempo y dónde caen los golpes', () => {
  const wobble = [0.012, -0.009, 0.004, -0.015, 0.008, 0.011, -0.006, 0.002, -0.01, 0.007], taps = wobble.map((w, i) => 12.4 + i * 60 / 96 + w), g = tapGrid(taps); assert.ok(Math.abs(g.bpm - 96) < 0.6, g.bpm); assert.ok(Math.abs(g.from - 12.4) < 0.012, g.from); assert.equal(tapGrid([1, 1.5, 2]), null, 'con tres no basta'); assert.equal(tapGrid([1, 1.5, 4, 4.1, 9]), null, 'sin orden, tampoco');
  const missed = [0, 1, 2, 4, 5, 6, 7].map((k) => 3 + k * 0.5); assert.ok(Math.abs(tapGrid(missed).bpm - 120) < 0.01, 'si se salta uno, no pasa nada');
});

test('arrastrando las rayas: al principio se mueven todas; más adelante se estiran, con el principio quieto', () => {
  const g = { bpm: 120, from: 0.2 }; assert.deepEqual(pullGrid(g, 1.2, 0.05), { bpm: 120, from: 0.25 }); const far = pullGrid(g, 100.2, 0.1); assert.equal(far.from, 0.2); assert.ok(Math.abs(far.from + 200 * 60 / far.bpm - 100.3) < 1e-9, 'el golpe que se ha cogido va con el dedo'); assert.equal(pullGrid(g, 100.2, -99).bpm, 120, 'lo imposible no se hace'); const shifted = pullGrid({ bpm: 120, from: 0.2 }, 0.5, -0.6); assert.ok(shifted.from < 0);
});
