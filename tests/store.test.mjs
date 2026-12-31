import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore, openSettings } from '../js/store.js';
import { fakeDatabase } from './fakedb.mjs';

test('sin base de datos funciona igual, pero avisa de que olvida', async () => {
  const store = await openStore({ database: undefined, patience: 20 }); assert.equal(store.persistent, false); await store.putAudio('a', { bytes: new ArrayBuffer(4), mime: 'audio/mpeg' }); assert.equal((await store.getAudio('a')).bytes.byteLength, 4); assert.deepEqual(store.saved.songs, []);
});
test('guarda canciones, sonidos, audio y estado, y al abrir lo devuelve', async () => {
  const db = fakeDatabase(), one = await openStore({ database: db }); await one.put('songs', { id: 'x', name: 'Uno' }); await one.put('sounds', { id: 's' }); await one.putAudio('a1', { bytes: new ArrayBuffer(8), mime: 'audio/mpeg' }); await one.putAudio('a2', { bytes: new ArrayBuffer(8), mime: 'audio/mpeg' }); await one.saveState({ points: { neon: [] } });
  const two = await openStore({ database: db }); assert.equal(two.persistent, true); assert.equal(two.saved.songs[0].name, 'Uno'); assert.equal(two.saved.sounds.length, 1); assert.deepEqual(two.saved.state, { points: { neon: [] } }); await two.remove('songs', 'x'); await two.sweep(['a2']); assert.equal(await two.getAudio('a1'), undefined); assert.ok(await two.getAudio('a2')); assert.equal((await openStore({ database: db })).saved.songs.length, 0);
});
test('si iOS cierra la base de datos a media sesión, se abre otra vez', async () => { const db = fakeDatabase(), store = await openStore({ database: db }); db.breakNext(); await store.put('songs', { id: 'y' }); assert.equal((await openStore({ database: db })).saved.songs.length, 1); });
test('sin sitio, lo dice en claro', async () => { const db = fakeDatabase(), store = await openStore({ database: db }); db.full = true; await assert.rejects(store.put('songs', { id: 'z' }), /No queda sitio/); });
test('si la base de datos no contesta, no se queda esperando', async () => { const db = fakeDatabase(); db.silent = true; const store = await openStore({ database: db, patience: 30 }); assert.equal(store.persistent, false); assert.equal(store.lost, true); });
test('los ajustes tienen valor por defecto y sobreviven', () => {
  const kept = new Map(), storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, one = openSettings({ volume: 0.9, key: '' }, storage); assert.equal(one.get('volume'), 0.9); one.set('volume', 0.5); assert.equal(openSettings({ volume: 0.9 }, storage).get('volume'), 0.5); assert.ok([...kept.keys()].every((k) => k.startsWith('cabina.')));
  const broken = openSettings({ volume: 0.9 }, { getItem: () => '{', setItem: () => { throw new Error('no'); } }); assert.equal(broken.get('volume'), 0.9); assert.equal(broken.set('volume', 1), false); assert.equal(broken.get('volume'), 1);
});
