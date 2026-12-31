import test from 'node:test';
import assert from 'node:assert/strict';
import { createMaker } from '../js/maker.js';

const tick = () => new Promise((r) => setTimeout(r, 0)), settle = async () => { for (let i = 0; i < 6; i++) await tick(); };
function shop({ jobs, fail } = {}) {
  const log = [], waits = [], added = [], values = { ...(jobs && { jobs }) }; let count = 0, saved = 0; const state = { get: (k, f) => values[k] ?? f, set: (k, v) => { values[k] = v; }, flush: async () => { saved++; } };
  const ai = { order: async ({ kind }) => { log.push(`encargo ${kind}`); if (kind === 'frase') return { speech: { model: 'g', input: 'Hola' }, said: 'Hola', sound: { name: 'Hola', icon: 'speaking-head', color: 'p', voice: true } }; const job = { model: 'm', queue_id: `q${++count}` }; return kind === 'cancion' ? { job, song: { name: 'Luna alta', asked: 122, made: { text: 'house', model: 'ACE' } } } : { job, sound: { name: 'Láser', icon: 'robot' } }; } };
  const wait = (extra) => new Promise((resolve, reject) => waits.push({ ...extra, arrive: (mime = 'audio/mpeg') => resolve({ bytes: new ArrayBuffer(4), mime }), fail: (kind) => reject(Object.assign(new Error('mal'), { kind })) }));
  const venice = { collect: (job, { onProgress }) => wait({ job, onProgress }), speak: (body) => wait({ body }), finish: async (job) => { log.push(`borra ${job?.queue_id}`); } };
  const crate = { add: async (song) => { if (fail) throw new Error('roto'); added.push(song); return { id: 'mia-1', name: song.name }; } }, shots = { add: async (sound) => { if (fail) throw new Error('roto'); added.push(sound); return { id: 'mio-1', ...sound }; } };
  const done = [], problems = [], maker = createMaker({ ai, venice, state, crate, shots, newId: () => `j${count + 1}`, onDone: (r) => done.push(r), onProblem: (e) => problems.push(e.kind ?? e.message) }); return { maker, log, waits, done, problems, added, values, get saved() { return saved; } };
}

test('el recibo se guarda antes de esperar, y la canción llega a la maleta con su tempo', async () => {
  const s = shop(), job = await s.maker.create({ kind: 'cancion', text: 'house' }); assert.deepEqual(s.values.jobs.map((j) => j.id), [job.id]); assert.ok(s.saved > 0, 'guardado ya: está pagado'); assert.deepEqual(s.maker.songs(), [{ id: job.id, name: 'Luna alta', part: 0 }]);
  s.waits[0].onProgress(0.4); assert.equal(s.maker.songs()[0].part, 0.4); s.waits[0].arrive('audio/flac'); await settle(); const { bytes, ...song } = s.added[0]; assert.deepEqual(song, { mime: 'audio/flac', name: 'Luna alta', asked: 122, source: 'ia', made: { text: 'house', model: 'ACE' } }); assert.equal(s.done[0].song.id, 'mia-1'); assert.deepEqual(s.values.jobs, []); assert.ok(s.log.includes('borra q1'));
});

test('un sonido llega como sonido, para el botón que lo pidió', async () => { const s = shop(); await s.maker.create({ kind: 'sonido', text: 'láser' }, { slot: 3 }); s.waits[0].arrive(); await settle(); assert.equal(s.done[0].sound.name, 'Láser'); assert.deepEqual(s.done[0].target, { slot: 3 }); assert.equal(s.maker.songs().length, 0); });

test('al volver a abrir la app se recoge lo que quedó a medias, sin pagarlo otra vez', async () => {
  const s = shop({ jobs: [{ id: 'viejo', venice: { model: 'm', queue_id: 'q9' }, kind: 'cancion', song: { name: 'Vieja', asked: 100 } }, { id: 'roto' }, null] }); s.maker.resume(); s.maker.resume(); await tick(); assert.equal(s.waits.length, 1); s.waits[0].arrive(); await settle(); assert.equal(s.done[0].song.name, 'Vieja'); assert.ok(!s.log.some((l) => l.startsWith('encargo')));
});

test('si Venice dice que no llegará, se olvida; si solo falla la red, se guarda para luego', async () => { for (const [kind, left] of [['content', 0], ['expired', 0], ['slow', 1], ['network', 1]]) { const s = shop(); await s.maker.create({ kind: 'cancion', text: 'x' }); s.waits[0].fail(kind); await settle(); assert.equal(s.values.jobs.length, left, kind); assert.deepEqual(s.problems, [kind]); } });

test('si lo que llega no se puede abrir, se avisa y no se queda atascado', async () => { const s = shop({ fail: true }); await s.maker.create({ kind: 'cancion', text: 'x' }); s.waits[0].arrive(); await settle(); assert.deepEqual(s.values.jobs, []); assert.deepEqual(s.problems, ['roto']); });

test('una frase al momento no deja recibo, y quien la pidió se puede quedar con ella', async () => {
  const s = shop(), taken = []; await s.maker.create({ kind: 'frase', text: 'Hola' }, { slot: 1 }, { take: (made) => { taken.push(made); return true; } }); assert.deepEqual(s.values.jobs ?? [], []); s.waits[0].arrive('audio/wav'); await settle(); assert.equal(taken[0].sound.name, 'Hola'); assert.equal(taken[0].said, 'Hola'); assert.equal(s.done.length, 0);
  const bad = shop(), heard = []; await bad.maker.create({ kind: 'frase', text: 'Hola' }, {}, { fail: (e) => { heard.push(e.kind); return true; } }); bad.waits[0].fail('server'); await settle(); assert.deepEqual(heard, ['server']); assert.deepEqual(bad.problems, []);
});
