import test from 'node:test';
import assert from 'node:assert/strict';
import { createDesk, LOOPS, EFFECTS, PADS } from '../js/desk.js';

const idle = () => ({ loaded: false, seconds: 0, speed: 0, playing: false, preview: false, ended: false, hand: false, tempo: 1, bpm: null, beat: 0, cue: 0, loop: null, armed: false, loud: 0 });
const SONGS = { neon: { id: 'neon', name: 'Neón', bpm: 126, from: 0.1, key: 9, minor: true, seconds: 200, marks: [['Entrada', 0.1], ['Drop', 76.29]] }, sat: { id: 'sat', name: 'Satélite', bpm: 124, from: 0.1, key: 4, minor: true, seconds: 204, marks: [['Entrada', 0.1]] }, tiza: { id: 'tiza', name: 'Tiza', bpm: 90, from: 0.1, seconds: 200, marks: [['Entrada', 0.1]] }, rara: { id: 'rara', name: 'Rara', bpm: null, from: 0, seconds: 100, marks: [['Entrada', 0]] } };
function setup({ slow = {} } = {}) {
  const sent = [], saved = new Map(), said = [], engine = { sent, report: { at: 0, decks: [idle(), idle()] }, send: (...o) => sent.push(o), load: (d, track, options) => { sent.push(['load', d, track, options]); Object.assign(engine.report.decks[d], idle(), { loaded: true, bpm: track.bpm }); }, seconds: (d) => engine.report.decks[d].seconds, deck: (d) => engine.report.decks[d] };
  const crate = { song: (id) => SONGS[id] ?? null, points: (id) => saved.get(id) ?? SONGS[id].marks.map(([name, at]) => ({ name, at })), setPoints: (id, points) => saved.set(id, points), async open(id, step) { step?.('Abriendo'); if (slow[id]) await slow[id]; const s = SONGS[id]; if (!s) throw new Error('No está.'); return { track: { left: new Int16Array(4), right: new Int16Array(4), sr: 48000, bpm: s.bpm, from: s.from, gain: 1 }, wave: { rate: 150 } }; } };
  const desk = createDesk({ engine, crate, say: (text, more) => said.push([text, more]) }); return { desk, engine, crate, sent, said, saved, on: (d, over) => Object.assign(engine.report.decks[d], { loaded: true, playing: true, speed: 1 }, over) };
}
const last = (sent, what) => sent.filter((o) => o[0] === what).at(-1);

test('pone una canción en un plato, con sus puntos y por el principio', async () => {
  const { desk, sent } = setup(); const waiting = desk.load(0, 'neon'); assert.equal(desk.decks[0].loading.name, 'Neón'); assert.equal(await waiting, true); const d = desk.decks[0]; assert.equal(d.loading, null); assert.equal(d.song.name, 'Neón'); assert.deepEqual(d.grid, { bpm: 126, from: 0.1 }); assert.ok(d.wave); assert.equal(d.points.length, PADS); assert.equal(d.points[1].name, 'Drop'); assert.equal(d.points[2], null);
  assert.deepEqual(last(sent, 'load')[3], { at: 0.1 });
});

test('un disco nuevo llega con los mandos de su plato en el centro', async () => {
  const { desk, sent } = setup(); await desk.load(0, 'neon'); desk.knob(0, 'low', -1); desk.knob(0, 'filter', 0.4); desk.tempo(0, 1.03); await desk.load(0, 'sat'); const d = desk.decks[0]; assert.deepEqual([d.low, d.mid, d.high, d.filter, d.tempo], [0, 0, 0, 0, 1]); assert.deepEqual(last(sent, 'tempo'), ['tempo', 0, 1]); assert.ok(sent.some((o) => String(o) === 'knob,0,low,0')); assert.equal(d.volume, 1, 'el volumen se queda como está');
});

test('no quita un disco que está sonando sin avisar', async () => {
  const { desk, said, on } = setup(); await desk.load(0, 'neon'); on(0, { loud: 0.5 }); assert.equal(await desk.load(0, 'sat'), false); assert.equal(desk.decks[0].song.id, 'neon'); assert.match(said[0][0], /está sonando/); assert.equal(said[0][1].action, 'Cambiar ya'); await said[0][1].onaction(); assert.equal(desk.decks[0].song.id, 'sat');
});

test('si se elige otra mientras carga, gana la última', async () => {
  let free; const { desk, sent } = setup({ slow: { neon: new Promise((r) => { free = r; }) } }); const first = desk.load(1, 'neon'), second = desk.load(1, 'sat'); assert.equal(await second, true); free(); assert.equal(await first, false); assert.equal(desk.decks[1].song.id, 'sat'); assert.equal(sent.filter((o) => o[0] === 'load').length, 1);
});

test('si no se puede abrir, lo dice y el plato sigue como estaba', async () => { const { desk, said } = setup(); await desk.load(0, 'neon'); assert.equal(await desk.load(0, 'nada'), false); assert.equal(desk.decks[0].song.id, 'neon'); assert.equal(desk.decks[0].loading, null); assert.match(said[0][0], /No está/); });

test('marcha y pausa responden al momento, aunque la mesa tarde en contestar', async () => {
  const { desk, sent, engine } = setup(); assert.equal(desk.toggle(0), false, 'sin disco no hace nada'); await desk.load(0, 'neon'); desk.toggle(0); assert.deepEqual(sent.at(-1), ['play', 0]); assert.equal(desk.playing(0), true); desk.toggle(0); assert.deepEqual(sent.at(-1), ['pause', 0]); assert.equal(desk.playing(0), false);
  engine.report.decks[0].playing = true; desk.heard(); assert.equal(desk.playing(0), false, 'un informe atrasado no le hace dudar'); for (let i = 0; i < 12; i++) desk.heard(); assert.equal(desk.playing(0), true, 'pero al final manda la mesa');
});

test('si se le da al play mientras el disco se abre, arranca en cuanto está', async () => {
  let free; const { desk, sent } = setup({ slow: { neon: new Promise((r) => { free = r; }) } }), played = () => sent.filter((o) => o[0] === 'play').length, waiting = desk.load(0, 'neon'); assert.equal(desk.toggle(0), true); assert.equal(desk.decks[0].loading.go, true); assert.equal(played(), 0); free(); assert.equal(await waiting, true); assert.deepEqual(sent.at(-1), ['play', 0]); assert.equal(desk.playing(0), true);
  const second = setup({ slow: { neon: new Promise((r) => { free = r; }) } }), more = second.desk.load(1, 'neon'); second.desk.toggle(1); second.desk.toggle(1); assert.equal(second.desk.decks[1].loading.go, false, 'otro toque lo deja en nada'); free(); await more; assert.equal(second.sent.some((o) => o[0] === 'play'), false);
});

test('con un disco sonando y otro abriéndose, el botón para el que suena', async () => {
  let free; const { desk, sent, on } = setup({ slow: { sat: new Promise((r) => { free = r; }) } }); await desk.load(0, 'neon'); on(0, { loud: 0.5 }); const waiting = desk.load(0, 'sat', { sure: true }); desk.toggle(0); assert.deepEqual(sent.at(-1), ['pause', 0]); free(); await waiting; assert.equal(sent.some((o) => o[0] === 'play'), false);
});

test('el tempo no se sale del recorrido, se clava en el centro y el recorrido se puede ampliar', async () => {
  const { desk, sent } = setup(); await desk.load(0, 'neon'); desk.tempo(0, 1.2); assert.equal(desk.decks[0].tempo, 1.08); desk.slide(0, 0.012); assert.equal(desk.decks[0].tempo, 1); desk.slide(0, -0.5); assert.ok(Math.abs(desk.decks[0].tempo - 0.96) < 1e-9); assert.ok(Math.abs(desk.at(0) + 0.5) < 1e-9); desk.range(0, 0.16); assert.ok(Math.abs(desk.decks[0].tempo - 0.96) < 1e-9, 'al ampliar no cambia lo que suena'); assert.ok(Math.abs(desk.at(0) + 0.25) < 1e-9); assert.deepEqual(last(sent, 'tempo')[0], 'tempo'); assert.ok(Math.abs(desk.bpm(0) - 126 * 0.96) < 1e-9);
});

test('al llevar el tempo a mano cerca del del otro plato, se clava en él', async () => {
  const { desk } = setup(); await desk.load(1, 'sat'); assert.equal(desk.twin(1), null, 'sin otro disco no hay a qué'); desk.slide(1, 0.2); assert.ok(Math.abs(desk.at(1) - 0.2) < 1e-9); await desk.load(0, 'neon'); const same = 126 / 124, at = (same - 1) / 0.08; assert.ok(Math.abs(desk.twin(1) - at) < 1e-9);
  for (const off of [0.07, -0.07, 0]) { desk.slide(1, at + off); assert.equal(desk.decks[1].tempo, same); } desk.slide(1, at + 0.2); assert.ok(Math.abs(desk.at(1) - at - 0.2) < 1e-9, 'más lejos, donde lo dejes'); desk.slide(1, 0.01); assert.equal(desk.decks[1].tempo, 1, 'y el centro sigue estando');
  desk.tempo(0, 1.02); assert.ok(Math.abs(desk.twin(1) - (126 * 1.02 / 124 - 1) / 0.08) < 1e-9, 'cuenta lo que se haya movido el otro');
});

test('la marca del otro tempo vale también para el doble y la mitad, y desaparece si no se llega', async () => {
  const { desk } = setup(); await desk.load(0, 'neon'); await desk.load(1, 'tiza'); assert.equal(desk.twin(1), null, 'de 90 a 126 no se llega'); desk.decks[0].grid.bpm = 174; desk.range(1, 0.08); assert.ok(Math.abs(desk.twin(1) - (87 / 90 - 1) / 0.08) < 1e-9, '174 es el doble de 87');
});

test('«Cuadrar» iguala con el otro, y si no puede dice por qué', async () => {
  const { desk, sent, said, on } = setup(); assert.equal(desk.match(1), false); await desk.load(1, 'sat'); assert.equal(desk.match(1), false); assert.match(said.at(-1)[0], /otro plato/); await desk.load(0, 'neon'); on(0, { bpm: 126 }); assert.equal(desk.match(1), true); assert.deepEqual(sent.at(-1), ['match', 1]); assert.ok(Math.abs(desk.bpm(1) - 126) < 1e-9);
  on(0, { bpm: 126 * 1.08 }); assert.equal(desk.match(1), true); assert.equal(desk.decks[1].range, 0.16, 'amplía el recorrido si hace falta');
  await desk.load(1, 'tiza'); assert.equal(desk.match(1), false); assert.match(said.at(-1)[0], /90.*136/); assert.equal(desk.decks[1].tempo, 1);
  await desk.load(1, 'rara'); assert.equal(desk.match(1), false); assert.match(said.at(-1)[0], /ritmo/);
});

test('un punto vacío se guarda donde va la canción, a tiempo; uno lleno salta', async () => {
  const { desk, sent, saved, on } = setup(); await desk.load(0, 'neon'); desk.point(0, 1); assert.deepEqual(sent.at(-1), ['point', 0, 76.29]); on(0, { seconds: 0.1 + 60 / 126 * 10.3 }); desk.point(0, 4); const made = desk.decks[0].points[4]; assert.equal(made.name, 'Punto 5'); assert.ok(Math.abs(made.at - (0.1 + 60 / 126 * 10)) < 1e-6); assert.equal(saved.get('neon')[4].at, made.at);
  const undo = desk.clearPoint(0, 4); assert.equal(desk.decks[0].points[4], null); undo(); assert.equal(desk.decks[0].points[4].at, made.at); desk.snap = false; assert.deepEqual(last(sent, 'snap'), ['snap', null, false]); desk.point(0, 5); assert.ok(Math.abs(desk.decks[0].points[5].at - (0.1 + 60 / 126 * 10.3)) < 1e-6, 'sin «a ritmo», justo donde se toca');
});

test('a un punto se le puede cambiar el nombre o traerlo a donde va la canción', async () => {
  const { desk, crate, engine } = setup(); await desk.load(0, 'neon'); desk.point(0, 4); const was = desk.decks[0].points[4]; desk.namePoint(0, 4, '  Estribillo '); assert.deepEqual(desk.decks[0].points[4], { name: 'Estribillo', at: was.at }); assert.equal(crate.points('neon')[4].name, 'Estribillo'); desk.namePoint(0, 4, ' '); assert.equal(desk.decks[0].points[4].name, 'Estribillo');
  engine.seconds = () => 20.03; desk.movePoint(0, 4); const { name, at } = desk.decks[0].points[4]; assert.equal(name, 'Estribillo'); assert.ok(Math.abs(at - 20.03) < 0.25 && Math.abs((at - 0.1) / (60 / 126) - Math.round((at - 0.1) / (60 / 126))) < 1e-6, 'en un golpe'); desk.movePoint(0, 7); assert.equal(desk.decks[0].points[7], null, 'uno vacío no se mueve');
});

test('los puntos son de la canción: valen en los dos platos', async () => { const { desk } = setup(); await desk.load(0, 'neon'); await desk.load(1, 'neon'); desk.point(0, 6); assert.deepEqual(desk.decks[1].points[6], desk.decks[0].points[6]); });

test('bucles y efectos', async () => {
  const { desk, sent, said, on } = setup(); assert.deepEqual(LOOPS, [0.25, 0.5, 1, 2, 4, 8, 16, 32]); assert.equal(EFFECTS.length, 8); desk.loop(0, 4); assert.equal(sent.length, 0); await desk.load(0, 'neon'); desk.loop(0, 4); assert.deepEqual(sent.at(-1), ['loopFor', 0, 4]); on(0, { loop: { from: 1, to: 2, beats: 4 } }); assert.equal(desk.loopOn(0), 4);
  desk.fx(0, 'eco', true); assert.deepEqual(sent.at(-1), ['fx', 0, 'eco', true]); assert.ok(desk.decks[0].held.has('eco')); desk.fx(0, 'eco', false); assert.ok(!desk.decks[0].held.size); await desk.load(1, 'rara'); desk.loop(1, 4); assert.match(said.at(-1)[0], /ritmo/);
});

test('el medidor dice si los golpes caen juntos y qué hacer', async () => {
  const { desk, on } = setup(); assert.equal(desk.gap().state, 'solo'); await desk.load(0, 'neon'); await desk.load(1, 'sat'); on(0, { bpm: 126, beat: 40 }); assert.equal(desk.gap().state, 'solo'); on(1, { bpm: 124, beat: 16 }); let g = desk.gap(); assert.equal(g.state, 'tempo'); assert.equal(g.up, 1, 'al azul le falta tempo');
  on(1, { bpm: 126, beat: 16.02 }); g = desk.gap(); assert.equal(g.state, 'clavado'); on(1, { bpm: 126, beat: 16.09 }); g = desk.gap(); assert.equal(g.state, 'casi'); assert.ok(g.beats > 0, 'el azul va adelantado'); on(1, { bpm: 126, beat: 15.7 }); g = desk.gap(); assert.equal(g.state, 'lejos'); assert.ok(Math.abs(g.beats + 0.3) < 1e-9);
  on(0, { bpm: 174, beat: 40.02 }); on(1, { bpm: 87, beat: 20 }); assert.equal(desk.gap().state, 'clavado', 'al doble también cuadra');
});

test('la palanca y los volúmenes', () => { const { desk, sent } = setup(); desk.cross(0.01); assert.equal(desk.x, 0, 'se clava en el centro'); desk.cross(-2); assert.equal(desk.x, -1); assert.deepEqual(sent.at(-1), ['cross', null, -1]); desk.knob(1, 'volume', 0.4); assert.equal(desk.decks[1].volume, 0.4); desk.knob(1, 'low', 0.03); assert.equal(desk.decks[1].low, 0, 'los mandos también'); });

test('al corregir la rejilla de una canción, los platos que la tienen se enteran', async () => { const { desk, sent } = setup(); await desk.load(1, 'neon'); desk.regrid('neon', { bpm: 63, from: 0.2 }); assert.deepEqual(sent.at(-1), ['grid', 1, { bpm: 63, from: 0.2 }]); assert.equal(desk.decks[1].grid.bpm, 63); });

test('si hay que empezar de nuevo, vuelve a poner los discos donde iban', async () => { const { desk, sent, engine } = setup(); await desk.load(0, 'neon'); await desk.restore([{ ...idle(), loaded: true, seconds: 42 }, idle()]); assert.equal(sent.filter((o) => o[0] === 'load').length, 2); assert.deepEqual(last(sent, 'load')[3], { at: 42 }); assert.equal(engine.report.decks[1].loaded, false); });
