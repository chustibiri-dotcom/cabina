import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../js/engine.js';
import { world, buffer, reaches } from './fakeaudio.mjs';
import { clicks } from './helpers.mjs';

const make = (w = world(), more = {}) => { const engine = createEngine({ Context: w.Context, Node: w.Node, session: w.session, later: w.later, onStuck: () => w.stuck.push('stuck'), wall: () => w.now, ...more }); return { w, engine }; };
const orders = (node) => node.sent.flatMap((m) => m.orders);
const deck = (over = {}) => ({ loaded: true, seconds: 10, speed: 1, playing: true, hand: false, loop: null, tempo: 1, bpm: 120, beat: 20, ...over });
const says = (w, at, a, b = deck({ loaded: false, playing: false, speed: 0, seconds: 0 })) => w.worklets.at(-1).port.onmessage({ data: { at, decks: [a, b] } });

test('abre el audio a 48 kHz y pone la mesa en el hilo de sonido, camino del altavoz', async () => {
  const { w, engine } = make(); assert.equal(await engine.open(), 'hilo'); const [ctx] = w.contexts, [node] = w.worklets;
  assert.equal(ctx.sampleRate, 48000); assert.match(w.modules[0], /js\/worklet\.js$/); assert.equal(node.options.numberOfOutputs, 2); assert.deepEqual(node.options.outputChannelCount, [2, 2]); assert.ok(reaches(node, ctx.destination)); assert.equal(w.session.type, 'playback');
});

test('sin hilo de sonido, la misma mesa suena en la página', async () => {
  for (const kind of ['noWorklet', 'badWorklet']) {
    const w = world(); w[kind] = true; const { engine } = make(w); assert.equal(await engine.open(), 'página'); const script = w.contexts[0].nodes.find((n) => n.type === 'script'); assert.ok(reaches(script, w.contexts[0].destination));
    const { left, right } = clicks(4); engine.load(0, { left, right, sr: 48000, bpm: 120, from: 0, gain: 1 }); engine.send('play', 0);
    const out = Array.from({ length: 4 }, () => new Float32Array(1024)), run = () => script.onaudioprocess({ playbackTime: w.now, outputBuffer: { length: 1024, getChannelData: (c) => out[c] } }); run();
    assert.ok(Math.max(...out[0]) > 0.3, 'suena'); assert.equal(engine.report.decks[0].playing, true); for (let i = 0; i < 40; i++) run(); assert.ok(engine.report.decks[0].seconds > 0.5);
  }
});

test('las órdenes llegan en orden, y las que se dan antes de abrir no se pierden', async () => {
  const { w, engine } = make(); engine.send('tempo', 0, 1.02); engine.send('knob', 1, 'low', -1); await engine.open(); engine.send('play', 0); engine.send('cross', null, 0.5);
  const got = orders(w.worklets[0]); assert.deepEqual(got.slice(-2), [['play', 0], ['cross', null, 0.5]]); assert.ok(got.some((o) => String(o) === 'tempo,0,1.02')); assert.ok(got.some((o) => String(o) === 'knob,1,low,-1'));
});

test('la canción pasa al hilo de sonido sin copiarse', async () => {
  const { w, engine } = make(); await engine.open(); const { left } = clicks(1), right = left.slice(); engine.load(1, { left, right, sr: 48000, bpm: 120, from: 0, gain: 0.8 }, { at: 0.1 }); const m = w.worklets[0].sent.at(-1);
  assert.equal(m.orders[0][0], 'load'); assert.equal(m.orders[0][1], 1); assert.equal(m.orders[0][2].gain, 0.8); assert.deepEqual(m.orders[0][3], { at: 0.1 }); assert.deepEqual(m.transfer, [left.buffer, right.buffer]);
  const mono = clicks(1); engine.load(0, { ...mono, sr: 48000 }); assert.equal(w.worklets[0].sent.at(-1).transfer.length, 1, 'si es mono, el mismo canal no se manda dos veces');
});

test('dice por dónde va cada plato entre aviso y aviso', async () => {
  const { w, engine } = make(); await engine.open(); w.advance(1); says(w, 1, deck({ seconds: 10, speed: 1.05 })); assert.ok(Math.abs(engine.seconds(0) - 10) < 0.002); w.advance(0.1); assert.ok(Math.abs(engine.seconds(0) - 10.105) < 0.004, engine.seconds(0));
  w.advance(5); assert.ok(engine.seconds(0) < 10.4, 'sin avisos no se inventa la canción entera'); assert.equal(engine.seconds(1), 0);
});

test('dentro de un bucle, la posición da la vuelta', async () => { const { w, engine } = make(); await engine.open(); w.advance(1); says(w, 1, deck({ seconds: 11.95, loop: { from: 10, to: 12, beats: 4 } })); w.advance(0.1); assert.ok(Math.abs(engine.seconds(0) - 10.05) < 0.01, engine.seconds(0)); });

test('un sonido suelto suena encima; si es largo, otro toque lo para', async () => {
  const { w, engine } = make(); await engine.open(); w.advance(1); const [ctx] = w.contexts, short = buffer(0.8), long = buffer(5);
  engine.shot('a', short); engine.shot('a', short); assert.equal(ctx.sources.length, 2, 'corto: vuelve a empezar'); assert.ok(ctx.sources[0].stopped); assert.ok(reaches(ctx.sources[1], ctx.destination)); assert.equal(engine.isShot('a'), true);
  assert.equal(engine.shot('b', long), true); w.advance(1); assert.equal(engine.shot('b', long), false, 'largo: se para'); assert.equal(engine.isShot('b'), false); assert.ok(engine.shotPart('a') > 0.99 || engine.shotPart('a') === null);
});

test('una voz baja un poco la música mientras habla', async () => {
  const { w, engine } = make(); await engine.open(); w.advance(1); engine.shot('v', buffer(1), { over: true }); w.advance(0.5); assert.ok(engine.meters().music < 0.6); w.advance(1.5); assert.ok(engine.meters().music > 0.95);
});

test('se despierta con el primer toque, y si el reloj de iOS está congelado, avisa y empieza de nuevo', async () => {
  const w = world(); w.startState = 'suspended'; w.frozen = true; const lost = [], { engine } = make(w, { onLost: (at) => lost.push(at) }); await engine.open(); says(w, 0, deck({ seconds: 42, playing: true })); engine.send('tempo', 0, 1.04); engine.send('play', 0);
  await engine.unlock(); assert.equal(w.contexts[0].state, 'running'); w.advance(2); assert.deepEqual(w.stuck, ['stuck']);
  w.frozen = false; await engine.unlock(); assert.equal(w.contexts.length, 2, 'otro contexto'); assert.equal(w.contexts[0].state, 'closed'); assert.equal(lost.length, 1); assert.equal(lost[0][0].seconds, 42); assert.ok(orders(w.worklets[1]).some((o) => String(o) === 'tempo,0,1.04'), 'los mandos se conservan'); assert.ok(!orders(w.worklets[1]).some((o) => o[0] === 'play'), 'pero no arranca solo');
});

test('si va bien, un toque más no abre otro', async () => { const { w, engine } = make(); await engine.open(); await engine.unlock(); w.advance(2); await engine.unlock(); assert.equal(w.contexts.length, 1); assert.deepEqual(w.stuck, []); });

test('al volver de otra app con el audio dormido, el siguiente toque lo arregla', async () => { const { w, engine } = make(); await engine.open(); await engine.unlock(); w.advance(2); w.frozen = true; const t = w.contexts[0]; Object.defineProperty(t, 'currentTime', { get: () => 2 }); engine.returned(); w.advance(1); assert.equal(w.stuck.length, 1); await engine.unlock(); assert.equal(w.contexts.length, 2); });

test('volumen, salida y tipo de sesión', async () => {
  const { w, engine } = make(); await engine.open(); engine.volume = 0.5; w.advance(1); assert.ok(Math.abs(engine.meters().volume - 0.25) < 0.01); engine.mix = true; assert.equal(w.session.type, 'ambient'); engine.capturing = true; assert.equal(w.session.type, 'play-and-record'); engine.capturing = false; engine.mix = false; assert.equal(w.session.type, 'playback');
});

test('con el cable partido, a un lado va la mezcla y al otro la escucha', async () => {
  const { w, engine } = make(); await engine.open(); const node = w.worklets[0], ears = node.outs.filter(([out]) => out === 1).map(([, n]) => n); assert.ok(ears.length); const [ctx] = w.contexts;
  assert.equal(engine.meters().split, 0); engine.split = true; w.advance(1); const m = engine.meters(); assert.ok(m.split > 0.99 && m.plain < 0.01); assert.ok(ears.some((n) => reaches(n, ctx.destination))); engine.split = false; w.advance(1); assert.ok(engine.meters().plain > 0.99);
});

test('mientras se graba la voz, la música se calla y luego vuelve a su volumen', async () => { const { w, engine } = make(), after = () => { w.advance(0.5); return engine.meters().volume; }; await engine.open(); engine.volume = 0.8; assert.ok(Math.abs(after() - 0.64) < 1e-9); engine.hush(true); assert.equal(after(), 0); engine.volume = 0.5; assert.equal(after(), 0, 'sigue callada'); engine.hush(false); assert.ok(Math.abs(after() - 0.25) < 1e-9); });
