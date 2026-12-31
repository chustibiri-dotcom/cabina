import test from 'node:test';
import assert from 'node:assert/strict';
import { songFromFile, createCrate } from '../js/crate.js';
import { createState } from '../js/state.js';
import { hear } from '../js/hear.js';
import { openStore } from '../js/store.js';
import { fakeDatabase } from './fakedb.mjs';
import { clicks, SR } from './helpers.mjs';

const HOUSE = { v: 1, songs: [{ id: 'neon', name: 'Neón', style: 'House', bpm: 126, from: 0.1, key: 9, minor: true, seconds: 8, hit: 0.1, marks: [['Entrada', 0.1], ['Drop', 4]], file: 'canciones/neon.mp3' }, { id: 'sat', name: 'Satélite', style: 'House', bpm: 124, from: 0.1, key: 4, minor: true, seconds: 8, hit: 0.1, marks: [], file: 'canciones/sat.mp3' }] };
/** `late`: lo que este navegador se come o añade al principio al abrir un MP3. */
async function setup({ db = fakeDatabase(), late = 0, bpm = 120, seconds = 20, fail } = {}) {
  const store = await openStore({ database: db }), problems = [], state = createState({ store, wait: 0, onError: (e) => problems.push(e.message) }), got = []; let time = 1000;
  const decode = async (bytes) => { if (fail) throw new Error('codec'); const c = clicks(seconds, { bpm, from: 0.1 + late }); return { left: c.left, right: c.right, sr: SR }; }, ear = async (song, want) => hear(song, want), download = async (file) => { got.push(file); return new ArrayBuffer(16); };
  return { db, store, state, problems, got, crate: createCrate({ store, state, catalog: HOUSE, decode, ear, download, clock: () => ++time }) };
}
const file = (n = 16) => new Uint8Array(n).fill(3).buffer;

test('trae las canciones de la casa, con sus puntos', async () => { const { crate } = await setup(); assert.deepEqual(crate.songs().map((s) => s.id), ['neon', 'sat']); const s = crate.song('neon'); assert.equal(s.source, 'casa'); assert.deepEqual(crate.points('neon'), [{ name: 'Entrada', at: 0.1 }, { name: 'Drop', at: 4 }]); assert.deepEqual(crate.points('sat'), [{ name: 'Entrada', at: 0.1 }], 'siempre hay al menos la entrada'); assert.equal(crate.song('nada'), null); });

test('al abrir una canción de la casa, la rejilla cae donde debe aunque el navegador recorte o añada silencio', async () => {
  for (const late of [0, 0.0261, -0.021]) { const { crate, got } = await setup({ late, bpm: 126 }), steps = [], { track, wave } = await crate.open('neon', (s) => steps.push(s)); assert.deepEqual(got, ['canciones/neon.mp3']); assert.ok(steps.length); assert.equal(track.bpm, 126); assert.equal(track.from, 0.1); assert.equal(wave.rate, 150); assert.ok(track.gain > 0); const first = track.left.findIndex((v) => Math.abs(v) > 6000) / SR; assert.ok(Math.abs(first - 0.1) < 0.0015, `con ${late}: ${first}`); }
});

test('una canción propia se analiza una vez, se guarda y sigue ahí al volver', async () => {
  const { crate, db } = await setup({ bpm: 112 }), song = await crate.add({ bytes: file(), mime: 'audio/mpeg', file: 'mi_cancion-final.mp3' }); assert.equal(song.name, 'Mi cancion final'); assert.equal(song.source, 'archivo'); assert.ok(Math.abs(song.bpm - 112) < 0.05); assert.ok(Math.abs(song.seconds - 20) < 0.01); assert.equal(crate.songs()[0].id, song.id, 'las propias, primero');
  const again = (await setup({ db, bpm: 112 })).crate, kept = again.song(song.id); assert.equal(kept.name, song.name); assert.equal(kept.bpm, song.bpm); const { track } = await again.open(song.id); assert.ok(Math.abs(track.bpm - 112) < 0.05);
});

test('el nombre y la portada salen del archivo si los lleva; el tempo escrito ayuda', async () => {
  const { crate, store } = await setup({ bpm: 90 }), song = await crate.add({ bytes: file(), mime: 'audio/mpeg', file: 'x.mp3', tags: { title: 'Título', artist: 'Autora', bpm: 90, cover: { bytes: new Uint8Array([1, 2]), mime: 'image/png' } } }); assert.equal(song.name, 'Título'); assert.equal(song.artist, 'Autora'); assert.equal((await store.getAudio(song.cover)).mime, 'image/png'); assert.ok(Math.abs(song.bpm - 90) < 0.05);
});

test('si no se puede abrir, o dura demasiado o muy poco, lo dice y no guarda nada', async () => {
  const bad = await setup({ fail: true }); await assert.rejects(bad.crate.add({ bytes: file(), file: 'x.mp3' }), /no puede abrir/); const long = await setup({ seconds: 13 * 60 }); await assert.rejects(long.crate.add({ bytes: file(), file: 'x.mp3' }), /12 minutos/); const short = await setup({ seconds: 3 }); await assert.rejects(short.crate.add({ bytes: file(), file: 'x.mp3' }), /muy corta/);
  for (const { crate } of [bad, long, short]) assert.equal(crate.songs().length, 2);
});

test('los puntos que cambia la persona se guardan por canción, también en las de la casa', async () => { const { crate, state, db } = await setup(); crate.setPoints('neon', [null, { name: 'Mío', at: 3.2 }]); await state.flush(); const again = (await setup({ db })).crate; assert.deepEqual(again.points('neon'), [null, { name: 'Mío', at: 3.2 }]); again.resetPoints('neon'); assert.equal(again.points('neon')[1].name, 'Drop'); });

test('corregir el ritmo: vale para las propias y para las de la casa, y se puede volver atrás', async () => { const { crate } = await setup({ bpm: 126 }); crate.regrid('neon', { bpm: 63, from: 0.2 }); assert.equal(crate.song('neon').bpm, 63); assert.equal((await crate.open('neon')).track.from, 0.2); assert.equal(crate.song('neon').fixed, true); crate.regrid('neon', null); assert.equal(crate.song('neon').bpm, 126); });

test('cambiar el nombre y quitar una canción, con vuelta atrás', async () => {
  const { crate, db } = await setup(), song = await crate.add({ bytes: file(), file: 'a.mp3' }); crate.rename(song.id, '  Nueva  '); assert.equal(crate.song(song.id).name, 'Nueva'); crate.rename(song.id, '   '); assert.equal(crate.song(song.id).name, 'Nueva'); const undo = await crate.remove(song.id); assert.equal(crate.song(song.id), null); await undo(); assert.equal(crate.song(song.id).name, 'Nueva'); assert.equal((await setup({ db })).crate.songs().length, 3); assert.equal(await crate.remove('neon'), null, 'las de la casa no se borran');
});

test('una canción a la que le falta el audio lo dice', async () => { const { crate, store } = await setup(), song = await crate.add({ bytes: file(), file: 'a.mp3' }); await store.sweep([]); await assert.rejects(crate.open(song.id), /ya no está en este dispositivo/); });

test('lo que no se entienda de lo guardado se arregla o se quita', async () => { const db = fakeDatabase(), store = await openStore({ database: db }); await store.put('songs', { id: 'mia-1', name: 7, bpm: 'x', seconds: -4, audio: 'a', marks: 'no' }); await store.put('songs', { id: 'mia-2' }); await store.saveState({ points: { neon: 'basura', sat: [{ name: 'a', at: 'b' }, { name: 'Bien', at: 2 }] }, grids: { neon: { bpm: -3 } } }); const { crate } = await setup({ db }); assert.equal(crate.songs().length, 3, 'sin audio no es una canción'); assert.equal(crate.song('mia-1').bpm, null); assert.equal(typeof crate.song('mia-1').name, 'string'); assert.equal(crate.points('neon')[0].name, 'Entrada'); assert.deepEqual(crate.points('sat'), [null, { name: 'Bien', at: 2 }]); assert.equal(crate.song('neon').bpm, 126); });

test('si se marca el compás a mano, afina el tempo y respeta en qué golpe se empezó', async () => { const { crate } = await setup({ bpm: 126 }); const s = await crate.study('neon', { bpm: 125, from: 0.1 + 2 * 60 / 126 + 0.02 }); assert.ok(Math.abs(s.bpm - 126) < 0.05, s.bpm); const beats = (s.from - 0.1) * 126 / 60; assert.ok(Math.abs(beats - Math.round(beats)) < 0.03, 'cae en un golpe'); assert.equal(((Math.round(beats) % 4) + 4) % 4, 2, 'el uno es donde empezó a marcar'); });

test('lo que llega sin comprimir se guarda en MP3 para no llenar el dispositivo; lo demás, tal cual', async () => {
  const { store, state } = await setup(), asked = [], make = (decode) => createCrate({ store, state, catalog: HOUSE, decode, ear: async (song, want) => hear(song, want), download: async () => new ArrayBuffer(1), shrink: async (raw) => { asked.push(raw.left.length); return { bytes: new ArrayBuffer(9), mime: 'audio/mpeg' }; } }), decode = async () => { const c = clicks(20); return { left: c.left, right: c.right, sr: SR }; }, crate = make(decode);
  const big = await crate.add({ bytes: file(20 * 176000), mime: 'audio/flac', file: 'a.flac' }); assert.deepEqual(asked, [20 * SR]); assert.deepEqual(await store.getAudio(big.audio), { bytes: new ArrayBuffer(9), mime: 'audio/mpeg' }); const small = await crate.add({ bytes: file(20 * 32000), mime: 'audio/mpeg', file: 'b.mp3' }); assert.equal(asked.length, 1); assert.equal((await store.getAudio(small.audio)).bytes.byteLength, 20 * 32000);
  const broken = createCrate({ store, state, catalog: HOUSE, decode, ear: async (song, want) => hear(song, want), download: async () => new ArrayBuffer(1), shrink: async () => { throw new Error('x'); } }), kept = await broken.add({ bytes: file(20 * 176000), mime: 'audio/flac', file: 'c.flac' }); assert.equal((await store.getAudio(kept.audio)).mime, 'audio/flac', 'si no se puede comprimir, se guarda como vino');
});

test('del nombre del archivo saca quién la canta y cómo se llama', () => {
  for (const [file, name, artist] of [['03 - Mi grupo - La nuestra.wav', 'La nuestra', 'Mi grupo'], ['Dua Lipa - Houdini (Official Music Video).mp3', 'Houdini', 'Dua Lipa'], ['houdini_[Official Audio] (128 kbps).mp3', 'Houdini', undefined], ['mi_cancion-final.mp3', 'Mi cancion final', undefined], ['Queen – Under Pressure (feat. David Bowie) - Remastered 2011.m4a', 'Under Pressure (feat. David Bowie)', 'Queen'], ['01 Intro.mp3', 'Intro', undefined], ['A - B - C.mp3', 'B - C', 'A'], ['.mp3', 'Mi canción', undefined], ['(Lyrics).mp3', 'Mi canción', undefined]]) assert.deepEqual(songFromFile(file), { name, artist }, file);
});
