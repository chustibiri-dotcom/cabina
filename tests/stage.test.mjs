import test from 'node:test';
import assert from 'node:assert/strict';
import { Booth } from '../js/booth.js';
import { createDesk } from '../js/desk.js';
import { CHALLENGES } from '../js/retos.js';
import { setStage } from '../js/stage.js';

const SR = 6000, SONGS = Object.fromEntries([['neon', 126], ['satelite', 124], ['trueno', 140], ['rara', null]].map(([id, bpm]) => [id, { id, name: id, bpm, from: 0.1, seconds: 60, marks: [['Entrada', 0.1], ['Ritmo', 0.1 + (bpm ? 16 * 60 / bpm : 5)]] }]));
/** La mesa de verdad, sin altavoces: el tiempo pasa al esperar. */
function room() {
  const booth = new Booth(SR), engine = { report: booth.report(), send: (...o) => booth.handle(o), load: (d, track, options) => booth.handle(['load', d, track, options]), seconds: (d) => booth.decks[d].seconds }; let desk = null;
  const run = (seconds) => { for (let n = Math.ceil(seconds * SR / 128); n > 0; n--) booth.render(new Float32Array(128), new Float32Array(128), 128); engine.report = booth.report(); desk.heard(); };
  const track = ({ bpm, from, seconds }) => { const left = new Float32Array(SR * seconds); if (bpm) for (let b = 0; from + b * 60 / bpm < seconds - 0.1; b++) { const at = Math.round((from + b * 60 / bpm) * SR); for (let i = 0; i < 300; i++) left[at + i] = 0.6 * Math.sin(i / 5) * (1 - i / 300); } return { left, right: left, sr: SR, frames: left.length, bpm, from, gain: 1 }; };
  const crate = { song: (id) => SONGS[id], points: (id) => SONGS[id].marks.map(([name, at]) => ({ name, at })), setPoints() {}, async open(id) { return { track: track(SONGS[id]), wave: {} }; } }; desk = createDesk({ engine, crate });
  return { desk, engine, booth, run, stage: (ready) => setStage({ desk, engine, wait: async (ms) => run(ms / 1000) }, ready) };
}

test('prepara dos platos juntos y con la palanca donde toca', async () => {
  const { desk, run, stage } = room(); await desk.load(0, 'neon'); await desk.load(1, 'satelite'); desk.knob(0, 'low', -1); desk.knob(1, 'volume', 0.2); desk.tempo(0, 1.05); await stage({ on: [true, true], apart: 'nada', x: -1 }); run(0.5);
  assert.equal(desk.gap().state, 'clavado'); assert.equal(desk.x, -1); assert.deepEqual([desk.decks[0].low, desk.decks[1].volume, desk.decks[0].tempo], [0, 1, 1]); assert.deepEqual(desk.decks.map((x) => x.song.id), ['neon', 'satelite'], 'si combinan, no los cambia');
});
test('para igualar el tempo, los deja a tempos claramente distintos', async () => { const { desk, run, stage } = room(); await desk.load(0, 'neon'); await desk.load(1, 'satelite'); await stage({ on: [true, true], apart: 'tempo', x: 0 }); run(0.5); assert.equal(desk.gap().state, 'tempo'); const off = Math.abs(desk.bpm(1) / desk.bpm(0) - 1); assert.ok(off > 0.03 && off < 0.07, off); });
test('para cuadrar los golpes: el mismo tempo, pero el azul descolocado', async () => { const { desk, run, stage } = room(); await stage({ on: [true, true], apart: 'golpes', x: 0 }); run(0.3); const { state, beats } = desk.gap(); assert.equal(state, 'lejos'); assert.ok(Math.abs(beats) > 0.25 && Math.abs(beats) < 0.4, beats); });
test('si lo que hay puesto no sirve para el reto, pone dos que combinan', async () => {
  const { desk, run, stage } = room(); await desk.load(0, 'trueno'); await desk.load(1, 'rara'); await stage({ on: [true, true], apart: 'nada' }); run(0.3); assert.deepEqual(desk.decks.map((x) => x.song.id), ['neon', 'satelite']); assert.equal(desk.gap().state, 'clavado');
  await desk.load(0, 'trueno', { sure: true }); await stage({ on: [true, false], x: 0 }); run(0.3); assert.equal(desk.decks[0].song.id, 'trueno', 'con un solo plato vale cualquiera con ritmo'); assert.deepEqual([desk.playing(0), desk.playing(1)], [true, false]);
});
test('empieza donde entra el ritmo, y para lo que tenga que estar parado', async () => { const { desk, engine, run, stage } = room(); await desk.load(0, 'neon'); await desk.load(1, 'satelite'); desk.toggle(0); desk.toggle(1); run(1); await stage({ on: [false, false], x: 0 }); run(0.5); assert.deepEqual([desk.playing(0), desk.playing(1)], [false, false]); await stage({ on: [true, false] }); run(0.1); assert.ok(Math.abs(engine.seconds(0) - SONGS.neon.marks[1][1]) < 1.8, String(engine.seconds(0))); });
test('la primera sesión no toca nada de lo que haya puesto', async () => { const { desk, run, stage } = room(); await desk.load(0, 'neon'); desk.knob(0, 'low', -1); desk.toggle(0); run(0.4); await stage(CHALLENGES.at(-1).ready); run(0.1); assert.equal(desk.playing(0), true); assert.equal(desk.decks[0].low, -1); });
