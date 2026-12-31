import test from 'node:test';
import assert from 'node:assert/strict';
import { openMic } from '../js/mic.js';

/** Un micrófono y un oído de mentira. */
function setup({ deny } = {}) {
  const log = [], tracks = [{ stop: () => log.push('micro cerrado') }], media = { getUserMedia: async (want) => { log.push(want.audio); if (deny) throw Object.assign(new Error('x'), { name: deny }); return { getTracks: () => tracks }; } };
  const engine = { capturing: false, unlock: async () => log.push('despierta'), hush: (on) => log.push(on ? 'calla' : 'vuelve'), ctx: { sampleRate: 48000, state: 'running', currentTime: 0, createMediaStreamSource: () => ({ disconnect: () => log.push('fuera') }) } }; let send;
  const listen = async (ctx, node, { onData }) => { send = (data) => onData({ frame: 0, data: [Float32Array.from(data)] }); return { stop: async () => log.push('oído fuera') }; }; return { log, media, engine, listen, say: (data) => send(data) };
}

test('graba lo que se dice, con la música callada, y lo devuelve todo seguido', async () => {
  const s = setup(), levels = [], mic = await openMic(s.engine, { media: s.media, listen: s.listen, onLevel: (v) => levels.push(v) }); assert.equal(s.engine.capturing, true); assert.ok(s.log.includes('calla')); assert.equal(s.log[0].echoCancellation, false); s.say([0.1, -0.5]); s.say([0.2, 0.25]); assert.deepEqual(levels, [0.5, 0.25]); assert.ok(Math.abs(mic.seconds - 4 / 48000) < 1e-9);
  const { data, sr } = await mic.stop(); assert.deepEqual([...data].map((v) => Math.round(v * 100) / 100), [0.1, -0.5, 0.2, 0.25]); assert.equal(sr, 48000); assert.equal(s.engine.capturing, false); assert.ok(s.log.includes('micro cerrado')); assert.ok(s.log.indexOf('vuelve') > s.log.indexOf('micro cerrado')); await mic.stop(); assert.equal(s.log.filter((l) => l === 'vuelve').length, 1, 'cerrar dos veces no hace nada');
});

test('sin permiso o sin micrófono lo explica y deja todo como estaba', async () => { for (const [deny, says] of [['NotAllowedError', /permiso/], ['NotFoundError', /ningún micrófono/]]) { const s = setup({ deny }); await assert.rejects(openMic(s.engine, { media: s.media, listen: s.listen }), says); assert.equal(s.engine.capturing, false); assert.ok(!s.log.includes('calla')); } await assert.rejects(openMic(setup().engine, { media: null }), /no deja usar/); });
