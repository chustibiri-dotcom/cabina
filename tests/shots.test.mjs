import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createShots, GROUPS, PADS, cleanSound } from '../js/shots.js';
import { createState } from '../js/state.js';
import { openStore } from '../js/store.js';
import { fakeDatabase } from './fakedb.mjs';
import { ICONS } from '../js/icons.js';

const HOUSE = JSON.parse(await readFile(new URL('../sonidos/indice.json', import.meta.url), 'utf8'));
const tone = (seconds, from = 0, level = 0.4, sr = 48000) => { const x = new Float32Array(seconds * sr); for (let i = Math.round(from * sr); i < x.length; i++) x[i] = level * Math.sin(i / 20); return [x]; };
async function setup({ db = fakeDatabase(), channels = tone(1) } = {}) {
  const store = await openStore({ database: db }), state = createState({ store, wait: 0 }), played = []; let decoded = 0;
  const shots = createShots({ store, state, catalog: HOUSE, open: async () => { decoded++; return { channels, sr: 48000 }; }, download: async () => new ArrayBuffer(8), makeBuffer: (ch, sr) => ({ channels: ch, duration: ch[0].length / sr }), play: (id, buffer, options) => { played.push([id, buffer.duration, options]); return true; } }); return { db, store, state, shots, played, count: () => decoded };
}

test('los sonidos de la casa existen, con dibujo, color y crédito donde hace falta', async () => {
  const icons = new Set(ICONS.map((i) => i.id)); assert.ok(HOUSE.sounds.length >= 30); assert.equal(new Set(HOUSE.sounds.map((s) => s.id)).size, HOUSE.sounds.length);
  for (const s of HOUSE.sounds) { assert.ok((await stat(new URL(`../${s.file}`, import.meta.url))).size > 200, s.id); assert.ok(icons.has(s.icon), `${s.id}: ${s.icon}`); assert.match(s.color, /^[rnyvzplc]$/); assert.ok(s.name.length <= 12, s.name); if (s.credit) assert.equal(s.credit.length, 3); }
});
test('hay una tanda de sonidos de hip hop, y los gritos mandan sobre la música', async () => {
  const hiphop = HOUSE.sounds.filter((s) => s.group === 'hiphop'); assert.ok(GROUPS.some(([id, name]) => id === 'hiphop' && name === 'Hip hop')); assert.ok(hiphop.length >= 12, String(hiphop.length)); for (const s of HOUSE.sounds) assert.ok(GROUPS.some(([id]) => id === s.group), `${s.id}: ${s.group}`);
  const { shots, played } = await setup(); shots.set(0, 'rewind'); await shots.hit(0); shots.set(0, 'sirenadub'); await shots.hit(0); assert.deepEqual(played.map((p) => p[2].over), [true, false], 'un grito baja la música; una sirena, no');
});
test('de entrada hay dieciséis botones, en dos tandas, y el último de la primera es para la voz', async () => { const { shots } = await setup(); assert.equal(PADS, 16); const pads = shots.pads(); assert.equal(pads.length, 16); assert.equal(pads[7], null, 'su hueco para la voz'); assert.ok(pads.filter(Boolean).every((s) => s.name)); assert.equal(pads.filter(Boolean).length, 15); assert.deepEqual(pads.slice(0, 3).map((s) => s.id), ['bocina', 'sirena', 'laser']); });
test('tocar un botón abre el sonido una vez y lo lanza; las voces mandan sobre la música', async () => {
  const { shots, played, count } = await setup(); assert.equal(await shots.hit(0), true); await shots.hit(0); assert.equal(count(), 1); assert.equal(played.length, 2); assert.equal(played[0][0], 'boton-0'); assert.equal(played[0][2].over, false); const voice = shots.pads().findIndex((s) => s?.group === 'voces'); await shots.hit(voice); assert.equal(played[2][2].over, true); assert.equal(await shots.hit(7), null, 'vacío');
});
test('se puede cambiar lo que hay en un botón, y se recuerda', async () => { const { shots, state, db } = await setup(), undo = shots.set(3, 'trueno'); assert.equal(shots.pads()[3].id, 'trueno'); await state.flush(); assert.equal((await setup({ db })).shots.pads()[3].id, 'trueno'); undo(); assert.notEqual(shots.pads()[3].id, 'trueno'); shots.set(2, null); assert.equal(shots.pads()[2], null); });
test('un sonido propio empieza donde se oye algo, suena tan fuerte como los demás y se guarda', async () => {
  const { shots, db, store } = await setup({ channels: tone(1.5, 0.5, 0.05) }), s = await shots.add({ bytes: new ArrayBuffer(8), mime: 'audio/wav', name: 'Mi voz', icon: 'microphone', color: 'c', voice: true }); assert.ok(Math.abs(s.from - 0.5) < 0.02, s.from); assert.ok(s.gain > 2); assert.equal(s.group, 'voces'); shots.set(7, s.id); assert.equal(shots.pads()[7].name, 'Mi voz'); assert.ok(await store.getAudio(s.audio));
  const { buffer } = await shots.get(s.id); assert.ok(Math.abs(buffer.duration - 1) < 0.02, 'sin el silencio de delante'); const again = await setup({ db, channels: tone(1) }); assert.equal(again.shots.own()[0].name, 'Mi voz'); assert.deepEqual(again.shots.uses(), [s.audio]);
  const undo = await shots.remove(s.id); assert.equal(shots.pads()[7], null, 'se quita también del botón'); await undo(); assert.equal(shots.pads()[7].id, s.id); shots.edit(s.id, { name: 'Otra', color: 'v' }); assert.equal(shots.pads()[7].name, 'Otra');
});
test('un silencio no vale como sonido, ni uno larguísimo', async () => { await assert.rejects((await setup({ channels: tone(1, 0, 0) })).shots.add({ bytes: new ArrayBuffer(8) }), /no se oye nada/); await assert.rejects((await setup({ channels: [new Float32Array(48000 * 61).fill(0.2)] })).shots.add({ bytes: new ArrayBuffer(8) }), /un minuto/); });
test('lo guardado que no se entiende no rompe los botones', async () => { const db = fakeDatabase(), store = await openStore({ database: db }); await store.put('sounds', { id: 'mio-1', name: {}, icon: 'nada', color: 9, audio: 'a', gain: 'x' }); await store.saveState({ pads: ['no-existe', 5, null, 'laser'] }); const { shots } = await setup({ db }); assert.equal(shots.own()[0].icon, 'musical-note'); const pads = shots.pads(); assert.equal(pads.length, 16); assert.equal(pads[0], null); assert.equal(pads[3].id, 'laser'); assert.equal(cleanSound({ id: 'x' }), null); });
